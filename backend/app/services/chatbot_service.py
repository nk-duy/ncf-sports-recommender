import time
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from app.core.commerce import (
    SHIPPING_DISCOUNT,
    SHIPPING_DISCOUNT_THRESHOLD,
    SHIPPING_OPTIONS,
    active_discount_percent,
    shipping_fee,
    voucher_availability,
)
from app.models.product import Product, ProductVariant
from app.models.user import User
from app.repositories.chatbot_repository import chatbot_repository
from app.schemas.chatbot import (
    ChatbotMessageRequest,
    ChatbotResponse,
    ChatbotSearchContext,
    ChatbotSizeAdvice,
    ChatbotSizeContext,
    ChatbotVoucherCard,
)
from app.services.chatbot_nlu import (
    CROSS_SELL_INTENT_KEYWORDS,
    GREETING_KEYWORDS,
    ITEM_KEYWORD_EN_LABELS,
    SPECIFIC_ITEM_KEYWORDS,
    PERSONAL_NCF_KEYWORDS,
    POLICY_INTENT_KEYWORDS,
    PRODUCT_TYPE_EN_LABELS,
    PROMO_ONLY_KEYWORDS,
    RECOMMENDATION_TRIGGER_KEYWORDS,
    SIZE_INTENT_KEYWORDS,
    SPORT_EN_LABELS,
    VOUCHER_INTENT_KEYWORDS,
    ParsedChatbotEntities,
    calculate_clothing_size,
    calculate_shoe_size,
    color_label,
    compute_effective_price,
    get_available_variants,
    has_phrase,
    matches_available_options,
    parse_chatbot_message,
    strip_accents,
    to_product_card,
)
from app.services.recommendation_service import RecommendationService, recommendation_service


class ChatbotService:
    """
    Trợ lý Tư vấn & Tra cứu KADY Sports (Rule-based NLU + PyTorch NeuMF 32D):
    Kết hợp bộ phân tích ngôn ngữ tự nhiên tiếng Việt/Anh (chatbot_nlu) + truy vấn kho (ChatbotRepository)
    cùng mô hình học sâu NeuMF 32D, bán kèm Cosine 32D và bộ lọc khử trùng lặp 3 tầng.
    """

    @staticmethod
    def _elapsed_ms(t0: float) -> float:
        return round((time.perf_counter() - t0) * 1000, 2)

    @staticmethod
    def _get_user_ncf_scores(user: Optional[User]) -> Dict[str, float]:
        if not user or not recommendation_service._load_model():
            return {}
        user_to_index = (recommendation_service.mappings or {}).get("user_to_index", {})
        for uid_candidate in (str(user.id), user.username, user.email):
            if uid_candidate and uid_candidate in user_to_index:
                u_idx = user_to_index[uid_candidate]
                return recommendation_service._predict_in_memory_ncf(u_idx, exclude_ids=[])
        return {}

    @staticmethod
    def _rank_and_deduplicate(
        candidates: List[Product],
        user: Optional[User],
        ncf_scores: Dict[str, float],
        target_sport: Optional[str] = None,
        specific_keyword: Optional[str] = None,
        top_k: int = 4,
    ) -> List[Product]:
        """Xếp hạng ứng viên bằng điểm NCF 32D + thưởng ngữ cảnh/từ khóa và khử trùng lặp 3 tầng."""
        interested_sports = set(user.interested_sports or []) if user else set()
        kw_norm = strip_accents(specific_keyword) if specific_keyword else ""

        now = datetime.now(timezone.utc)
        scored: List[Tuple[float, Product]] = []
        for p in candidates:
            ncf_prob = ncf_scores.get(p.product_id, 0.55)
            sport_bonus = (
                0.35
                if (target_sport and p.sport_type == target_sport)
                else (0.20 if (p.sport_type in interested_sports) else 0.0)
            )
            kw_bonus = 0.30 if (kw_norm and kw_norm in strip_accents(p.name)) else 0.0
            rating_bonus = float(p.rating or 4.5) * 0.05
            promo_bonus = 0.06 if active_discount_percent(p, now) else 0.0
            total_score = ncf_prob + sport_bonus + kw_bonus + rating_bonus + promo_bonus

            scored.append((total_score, p))

        scored.sort(key=lambda item: item[0], reverse=True)
        ordered = [item[1] for item in scored]
        return RecommendationService._filter_duplicate_recs(ordered, top_k)

    async def _handle_size_advice(
        self,
        parsed: ParsedChatbotEntities,
        lang: str,
        current_user: Optional[User],
        ncf_scores: Dict[str, float],
        context_product: Optional[Product],
        t0: float,
        previous: ChatbotSizeContext | None = None,
        preferred_gender: str | None = None,
    ) -> ChatbotResponse:
        """Luồng 1: Tư vấn chọn size quần áo / giày và lọc sản phẩm sẵn hàng đúng size."""
        if not parsed.has_body_metrics and previous is None:
            reply = (
                "Để mình tính **Size chuẩn phom thể thao** cho bạn nhé! Bạn hãy nhắn cho mình:\n"
                "• **Quần áo:** Giới tính + Chiều cao + Cân nặng *(VD: Nam cao 1m72 nặng 68kg)*\n"
                "• **Giày thể thao:** Chiều dài bàn chân *(VD: Chân dài 25.5cm)*"
                if lang == "vi"
                else "I'd love to calculate your exact **athletic size**! Just send me:\n"
                "• **Apparel:** Gender + Height + Weight *(e.g., Male 172cm 68kg)*\n"
                "• **Footwear:** Foot length in cm *(e.g., Foot 25.5cm)*"
            )
            return ChatbotResponse(
                intent="size_advice",
                reply=reply,
                suggested_replies=(
                    ["Nam cao 1m72 nặng 68kg", "Nữ cao 1m60 nặng 50kg", "Chân dài 25.5cm đi giày size gì?"]
                    if lang == "vi"
                    else ["Male 172cm 68kg", "Female 160cm 50kg", "Foot 25.5cm shoe size"]
                ),
                latency_ms=self._elapsed_ms(t0),
            )

        height_cm = parsed.body_metrics["height_cm"]
        weight_kg = parsed.body_metrics["weight_kg"]
        foot_cm = parsed.body_metrics["foot_cm"]
        gender = parsed.body_metrics["explicit_gender"] or (previous.gender if previous else None) or preferred_gender
        if previous is not None:
            height_cm = height_cm if height_cm is not None else previous.height_cm
            weight_kg = weight_kg if weight_kg is not None else previous.weight_kg
        target_sport = (
            parsed.detected_sport
            or (previous.sport_type if previous else None)
            or (context_product.sport_type if context_product else None)
        )

        cloth_size: Optional[str] = None
        shoe_eu: Optional[str] = None
        shoe_us: Optional[str] = None
        notes: List[str] = []

        if height_cm is not None and weight_kg is not None and gender:
            cloth_size, c_note = calculate_clothing_size(gender, height_cm, weight_kg, lang)
            notes.append(c_note)
        elif foot_cm is None:
            if height_cm is None:
                reply = "Bạn cao bao nhiêu cm?" if lang == "vi" else "How tall are you in centimetres?"
            elif weight_kg is None:
                reply = "Bạn nặng bao nhiêu kg?" if lang == "vi" else "How much do you weigh in kilograms?"
            else:
                reply = "Bạn muốn chọn theo bảng size nam hay nữ?" if lang == "vi" else "Which size chart should I use, men's or women's?"
            return ChatbotResponse(
                intent="size_advice",
                reply=reply,
                size_context=ChatbotSizeContext(
                    height_cm=height_cm, weight_kg=weight_kg, gender=gender, sport_type=target_sport
                ),
                latency_ms=self._elapsed_ms(t0),
            )

        if foot_cm is not None:
            shoe_eu, shoe_us = calculate_shoe_size(foot_cm)
            notes.append(
                "Nên cộng thêm 0.5 size nếu mang tất thể thao dày"
                if lang == "vi"
                else "Consider going +0.5 size up for thick cushioned sports socks"
            )

        gender_label = (
            ("Nam" if gender == "nam" else "Nữ")
            if lang == "vi"
            else ("Men" if gender == "nam" else "Women")
        )
        advice_obj = ChatbotSizeAdvice(
            gender_label=gender_label if cloth_size else None,
            clothing_size=cloth_size,
            shoe_eu=shoe_eu,
            shoe_us=shoe_us,
            note=" • ".join(notes),
        )

        primary_gender = "Nam" if gender == "nam" else "Nữ"
        target_product_type = parsed.detected_product_type
        if target_product_type == "Giày dép" and shoe_eu:
            target_size = shoe_eu
        elif target_product_type == "Quần áo" and cloth_size:
            target_size = cloth_size
        elif cloth_size:
            target_product_type, target_size = "Quần áo", cloth_size
        else:
            target_product_type, target_size = "Giày dép", shoe_eu

        candidates = await chatbot_repository.find_products_for_size_advice(
            product_type=target_product_type,
            allowed_genders=self._allowed_genders(gender),
            target_sport=target_sport,
        )
        criteria = ChatbotSearchContext(
            sport_type=target_sport,
            size=target_size,
            color=parsed.requested_color,
            min_price=parsed.min_price,
            max_price=parsed.max_price,
        )
        now = datetime.now(timezone.utc)
        matching, chosen_variants = self._match_products(candidates, criteria, now)
        ranked_prods = self._rank_and_deduplicate(matching, current_user, ncf_scores, target_sport=target_sport)

        parts_vi: List[str] = []
        parts_en: List[str] = []
        if cloth_size:
            parts_vi.append(f"trang phục **Size {cloth_size}** ({gender_label})")
            parts_en.append(f"apparel **Size {cloth_size}** ({gender_label})")
        if shoe_eu:
            parts_vi.append(f"giày thể thao **Size {shoe_eu} EU** (US {shoe_us})")
            parts_en.append(f"footwear **Size {shoe_eu} EU** (US {shoe_us})")

        if lang == "vi":
            reply = f"Size tham khảo theo số đo của bạn là {' và '.join(parts_vi)}."
            reply += " Đây là các mẫu có đúng phân loại còn hàng." if ranked_prods else " Hiện chưa tìm thấy mẫu còn hàng khớp size và các bộ lọc."
        else:
            reply = f"Estimated sizes: {' and '.join(parts_en)}."
            reply += " These options are in stock." if ranked_prods else " No in-stock items match this size and the selected filters."
        return ChatbotResponse(
            intent="size_advice",
            reply=reply,
            size_advice=advice_obj,
            products=[
                to_product_card(product, chosen_variants.get(id(product)), now=now)
                for product in ranked_prods
            ],
            suggested_replies=(
                ["Mã giảm giá hôm nay", "Gợi ý dành riêng cho bạn", "Giày chạy bộ dưới 2 triệu"]
                if lang == "vi"
                else ["Today's promo codes", "Personalized for you", "Running shoes under 2M"]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    async def _handle_voucher_intent(
        self,
        lang: str,
        current_user: Optional[User],
        ncf_scores: Dict[str, float],
        t0: float,
    ) -> ChatbotResponse:
        """Luồng 2: Tra cứu mã giảm giá đang hiệu lực kèm sản phẩm khuyến mãi nổi bật."""
        now_utc = datetime.now(timezone.utc)
        db_vouchers = await chatbot_repository.find_active_vouchers()
        voucher_cards: List[ChatbotVoucherCard] = []

        for v in db_vouchers:
            if voucher_availability(v, now_utc) is not None:
                continue
            min_ord = float(v.min_order_value or 0)
            minimum = self._format_vnd(min_ord, lang)
            if v.discount_type == "percent":
                percent = f"{v.discount_value:g}%"
                if lang == "vi":
                    percent = percent.replace(".", ",")
                desc = (
                    f"Giảm {percent} cho đơn từ {minimum}"
                    if lang == "vi"
                    else f"{percent} off orders from {minimum}"
                )
            elif v.discount_type == "freeship":
                desc = (
                    f"Giảm phí vận chuyển cho đơn từ {minimum}"
                    if lang == "vi"
                    else f"Shipping discount on orders from {minimum}"
                )
            else:
                discount = self._format_vnd(v.discount_value, lang)
                desc = (
                    f"Giảm trực tiếp {discount} cho đơn từ {minimum}"
                    if lang == "vi"
                    else f"{discount} off orders from {minimum}"
                )
            if v.discount_type != "fixed" and v.max_discount is not None:
                cap = self._format_vnd(v.max_discount, lang)
                desc += f", tối đa {cap}" if lang == "vi" else f", up to {cap}"
            voucher_cards.append(
                ChatbotVoucherCard(
                    code=v.code,
                    discount_type=v.discount_type,
                    discount_value=float(v.discount_value),
                    min_order_value=min_ord,
                    max_discount=v.max_discount,
                    description=desc,
                )
            )

        raw_promo_prods = await chatbot_repository.find_discounted_products(limit=35)
        promo_prods = [p for p in raw_promo_prods if active_discount_percent(p, now_utc)]
        top_promo = self._rank_and_deduplicate(promo_prods, current_user, ncf_scores, top_k=3)

        if not voucher_cards:
            reply = "Hiện chưa có mã giảm giá đang hiệu lực." if lang == "vi" else "There are no active promo codes right now."
        elif lang == "vi":
            reply = "Đây là các mã đang hiệu lực. Bạn có thể xem điều kiện của từng mã và kiểm tra lại ở bước thanh toán."
        else:
            reply = "These promo codes are active. Check each code’s conditions and confirm eligibility at checkout."
        if top_promo:
            reply += " Mình cũng tìm thấy vài sản phẩm đang giảm giá." if lang == "vi" else " Here are some products currently on sale."
        return ChatbotResponse(
            intent="voucher",
            reply=reply,
            vouchers=voucher_cards[:4],
            products=[to_product_card(p, now=now_utc) for p in top_promo],
            suggested_replies=(
                ["Gợi ý dành riêng cho bạn", "Phụ kiện mua kèm giỏ hàng", "Tư vấn chọn size"]
                if lang == "vi"
                else ["Personalized for you", "Cart matching accessories", "Size advisor"]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    async def _handle_cross_sell_intent(
        self,
        req: ChatbotMessageRequest,
        parsed: ParsedChatbotEntities,
        current_user: Optional[User],
        ncf_scores: Dict[str, float],
        context_product: Optional[Product],
        t0: float,
    ) -> ChatbotResponse:
        """Luồng 3: Gợi ý phụ kiện mua kèm bằng độ tương đồng Cosine 32D."""
        lang = req.language
        seed_ids = list(dict.fromkeys([pid for pid in req.cart_item_ids if pid]))
        if not seed_ids and context_product:
            seed_ids = [context_product.product_id]

        if seed_ids:
            cross_prods = await recommendation_service.get_cross_sell_recommendations(
                cart_item_ids=seed_ids, top_k=4
            )
            reply = (
                "Dựa trên các sản phẩm bạn đã chọn, đây là những **phụ kiện bổ trợ ăn ý và đồng bộ nhất** dành cho bạn:"
                if lang == "vi"
                else "Based on your selected items, here are the **best complementary sports accessories** for you:"
            )
            return ChatbotResponse(
                intent="cross_sell",
                reply=reply,
                products=[to_product_card(p) for p in cross_prods],
                suggested_replies=(
                    ["Mã giảm giá hôm nay", "Tư vấn chọn size", "Gợi ý dành riêng cho bạn"]
                    if lang == "vi"
                    else ["Today's promo codes", "Size advisor", "Personalized for you"]
                ),
                latency_ms=self._elapsed_ms(t0),
            )

        acc_prods = await chatbot_repository.find_accessories(sport_type=parsed.detected_sport, limit=40)
        ranked_acc = self._rank_and_deduplicate(
            acc_prods, current_user, ncf_scores, target_sport=parsed.detected_sport, top_k=4
        )
        reply = (
            "Giỏ hàng của bạn hiện đang trống, mình gợi ý trước các **phụ kiện thể thao thiết yếu** được đánh giá cao nhất nhé! Khi bạn thêm vợt hoặc giày vào giỏ, mình sẽ tự động gợi ý phụ kiện đồng bộ phù hợp."
            if lang == "vi"
            else "Your cart is currently empty — here are our top-rated **essential sports accessories**! Once you add shoes or rackets to your cart, I'll automatically suggest matching accessories."
        )
        return ChatbotResponse(
            intent="cross_sell",
            reply=reply,
            products=[to_product_card(p) for p in ranked_acc],
            suggested_replies=(
                ["Vợt Pickleball dưới 2 triệu", "Giày chạy bộ êm chân", "Mã giảm giá hôm nay"]
                if lang == "vi"
                else ["Pickleball paddles under 2M", "Cushioned running shoes", "Today's promo codes"]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    def _handle_greeting(
        self,
        lang: str,
        current_user: Optional[User],
        t0: float,
    ) -> ChatbotResponse:
        """Luồng 4: Chào hỏi và giới thiệu các khả năng tư vấn chính."""
        user_label = (current_user.full_name or current_user.username) if current_user else None
        if lang == "vi":
            greet_prefix = f"Xin chào **{user_label}**! " if user_label else "Xin chào bạn! "
            reply = (
                f"{greet_prefix}Mình là **Trợ lý Tư vấn KADY Sports**.\n"
                "Mình có thể hỗ trợ nhanh cho bạn:\n"
                "• Tìm giày, vợt, quần áo theo **bộ môn, size & tầm giá**\n"
                "• Đề xuất **gợi ý thông minh** dành riêng cho bạn\n"
                "• Tính **Size chuẩn**, săn **Mã giảm giá** & giải đáp **Vận chuyển/Đổi trả**"
            )
        else:
            greet_prefix = f"Hello **{user_label}**! " if user_label else "Hello there! "
            reply = (
                f"{greet_prefix}I'm the **KADY Sports Advisor**.\n"
                "I can help you with:\n"
                "• Finding gear by **sport, size & budget**\n"
                "• **Smart Picks** tailored to your style\n"
                "• **Size calculation**, active **Promo codes** & **Shipping/Return policies**"
            )
        return ChatbotResponse(
            intent="greeting",
            reply=reply,
            suggested_replies=(
                [
                    "✨ Gợi ý dành riêng cho bạn",
                    "🏸 Vợt cầu lông dưới 2 triệu",
                    "📏 Tư vấn chọn size",
                    "🎁 Mã giảm giá hôm nay",
                ]
                if lang == "vi"
                else [
                    "✨ Smart Picks for you",
                    "🏸 Badminton rackets under 2M",
                    "📏 Size advisor",
                    "🎁 Active promo codes",
                ]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    @staticmethod
    def _format_vnd(amount: float, lang: str) -> str:
        formatted = f"{int(amount):,}"
        return f"{formatted.replace(',', '.')}đ" if lang == "vi" else f"{formatted} VND"

    def _handle_policy_info(self, norm_msg: str, lang: str, t0: float) -> ChatbotResponse:
        """Giải đáp chính sách và hướng dẫn tra cứu theo luồng đặt hàng hiện tại."""
        if has_phrase(norm_msg, ("tra cuu don", "kiem tra don", "tinh trang don", "don hang cua toi",
                                 "track order", "order status")):
            reply = (
                "Mở **Tra cứu đơn hàng** và nhập mã đơn. Nếu đặt hàng với tài khoản, bạn cũng có thể xem "
                "**Tài khoản → Lịch sử mua hàng**. Đơn khách vãng lai cần mã truy cập, được lưu trong trình duyệt "
                "đã dùng để đặt hàng."
                if lang == "vi"
                else "Open **Track Order** and enter your order ID. Signed-in customers can also use "
                "**My Account → Order History**. For guest orders, use the browser that placed the order, "
                "which holds its access token."
            )
        elif has_phrase(norm_msg, ("phi ship", "tien ship", "cuoc phi", "van chuyen", "giao hang", "shipping",
                                   "delivery", "bao lau nhan", "freeship", "free shipping")):
            threshold = self._format_vnd(SHIPPING_DISCOUNT_THRESHOLD, lang)
            discount = self._format_vnd(SHIPPING_DISCOUNT, lang)
            rows = [
                f"• {name}: {self._format_vnd(fee, lang)} → "
                f"**{self._format_vnd(shipping_fee(option_id, SHIPPING_DISCOUNT_THRESHOLD), lang)}**"
                for option_id, (name, fee) in SHIPPING_OPTIONS.items()
            ]
            heading = (
                f"Đơn từ **{threshold}** được giảm **{discount}** phí giao hàng. "
                "Phí trước và sau khi đạt ngưỡng:"
                if lang == "vi"
                else f"Orders from **{threshold}** get **{discount}** off shipping. Fees before and after the threshold:"
            )
            reply = "\n".join([heading, *rows])
        else:
            reply = (
                "Bạn có thể xem điều kiện **đổi trả, bảo hành và đồng kiểm** ở trang **Chính sách** "
                "hoặc liên hệ cửa hàng qua **1900 6868** hay **support@kady.vn**."
                if lang == "vi"
                else "See the **Policies** page for returns, warranty and inspection terms, "
                "or contact the store at **1900 6868** or **support@kady.vn**."
            )
        return ChatbotResponse(
            intent="policy_info",
            reply=reply,
            suggested_replies=(
                ["Mã giảm giá hôm nay", "Tư vấn chọn size", "Gợi ý dành riêng cho bạn"]
                if lang == "vi"
                else ["Today's promo codes", "Size advisor", "Personalized for you"]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    def _handle_out_of_scope(self, lang: str, t0: float) -> ChatbotResponse:
        """Luồng 5c: Phản hồi lịch sự khi câu hỏi nằm ngoài phạm vi tư vấn sản phẩm thể thao."""
        reply = (
            "Xin lỗi, mình là trợ lý chuyên **tra cứu sản phẩm thể thao, tính size, mã giảm giá và chính sách của KADY Sports** nên chưa thể giải đáp câu hỏi này.\n"
            "Bạn hãy thử hỏi mình theo các gợi ý bên dưới nhé!"
            if lang == "vi"
            else "Sorry, I specialize in **KADY Sports gear lookup, size calculation, promo codes, and store policies**, so I can't answer off-topic questions.\n"
            "Try asking me one of the options below!"
        )
        return ChatbotResponse(
            intent="out_of_scope",
            reply=reply,
            suggested_replies=(
                [
                    "✨ Gợi ý dành riêng cho bạn",
                    "⚽ Giày đá bóng dưới 1 triệu",
                    "📏 Tư vấn chọn size",
                    "🚚 Phí ship & Đổi trả",
                ]
                if lang == "vi"
                else [
                    "✨ Smart Picks for you",
                    "⚽ Football boots under 1M",
                    "📏 Size advisor",
                    "🚚 Shipping & Returns",
                ]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    async def _handle_personal_ncf(
        self,
        req: ChatbotMessageRequest,
        detected_sport: Optional[str],
        current_user: Optional[User],
        t0: float,
    ) -> ChatbotResponse:
        """Luồng 5: Gợi ý cá nhân hóa trực tiếp từ NeuMF 32D + Visual 512D."""
        lang = req.language
        uid_str = str(current_user.id) if current_user and getattr(current_user, "id", None) else ""
        recs = await recommendation_service.get_recommendations_for_user(
            user_id=uid_str,
            top_k=4,
            current_product_id=req.current_product_id,
            sport_type=detected_sport,
        )
        sport_note = f" môn **{detected_sport}**" if detected_sport else ""
        reply = (
            f"Dựa trên sở thích và gu thể thao của bạn, đây là **Top sản phẩm{sport_note} phù hợp nhất** dành riêng cho bạn:"
            if lang == "vi"
            else "Tailored to your sporting preferences and style, here are your top **Personalized Picks**:"
        )
        return ChatbotResponse(
            intent="personal_ncf",
            reply=reply,
            products=[to_product_card(p) for p in recs],
            suggested_replies=(
                ["Phụ kiện mua kèm giỏ hàng", "Tư vấn chọn size", "Mã giảm giá hôm nay"]
                if lang == "vi"
                else ["Cart matching accessories", "Size advisor", "Today's promo codes"]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    @staticmethod
    def _allowed_genders(gender: str | None) -> list[str]:
        return [{"nam": "Nam", "nu": "Nữ"}[gender], "Unisex"] if gender in ("nam", "nu") else []

    @staticmethod
    def _price_in_range(price: int, lower: float | None, upper: float | None) -> bool:
        return (lower is None or price >= lower) and (upper is None or price <= upper)

    @staticmethod
    def _match_products(
        candidates: list[Product], criteria: ChatbotSearchContext, now: datetime
    ) -> tuple[list[Product], dict[int, ProductVariant]]:
        """Áp dụng các bộ lọc trên cùng một biến thể còn hàng."""
        matching: list[Product] = []
        variants: dict[int, ProductVariant] = {}
        keyword_aliases = dict(SPECIFIC_ITEM_KEYWORDS).get(criteria.keyword, ())
        if criteria.keyword:
            keyword_aliases = (*keyword_aliases, strip_accents(criteria.keyword))
        for product in candidates:
            if criteria.sport_type and product.sport_type != criteria.sport_type:
                continue
            if criteria.promo_only and not active_discount_percent(product, now):
                continue
            if keyword_aliases and not has_phrase(
                strip_accents(f"{product.name} {' '.join(product.category or [])}"), keyword_aliases
            ):
                continue
            if product.variants:
                eligible = [
                    variant for variant in get_available_variants(product, criteria.size, criteria.color)
                    if ChatbotService._price_in_range(compute_effective_price(product, variant, now=now),
                                                      criteria.min_price, criteria.max_price)
                ]
                if not eligible:
                    continue
                variants[id(product)] = min(eligible, key=lambda v: compute_effective_price(product, v, now=now))
            elif not (
                matches_available_options(product, criteria.size, criteria.color)
                and ChatbotService._price_in_range(compute_effective_price(product, now=now),
                                                   criteria.min_price, criteria.max_price)
            ):
                continue
            matching.append(product)
        return matching, variants

    @staticmethod
    def _search_criteria(
        req: ChatbotMessageRequest, parsed: ParsedChatbotEntities, context_product: Product | None
    ) -> ChatbotSearchContext:
        promo_only = has_phrase(parsed.norm_msg, PROMO_ONLY_KEYWORDS)
        has_new_product = parsed.detected_sport or parsed.detected_product_type or parsed.specific_kw
        has_new_price = parsed.min_price is not None or parsed.max_price is not None
        follow_up = not has_new_product and (
            parsed.requested_size or parsed.requested_color or has_new_price or promo_only
        )
        previous = req.search_context if follow_up and req.search_context else ChatbotSearchContext()
        sport = parsed.detected_sport or previous.sport_type
        product_type = parsed.detected_product_type or previous.product_type
        if context_product and has_phrase(parsed.norm_msg, ("tuong tu", "giong", "cung mon", "similar", "like this")):
            sport = sport or context_product.sport_type
            product_type = product_type or context_product.product_type

        gender = parsed.body_metrics["explicit_gender"] or previous.gender
        if gender is None and product_type == "Quần áo":
            gender = req.preferred_gender

        return ChatbotSearchContext(
            sport_type=sport,
            product_type=product_type,
            keyword=parsed.specific_kw or previous.keyword,
            size=parsed.requested_size or previous.size,
            color=parsed.requested_color or previous.color,
            min_price=parsed.min_price if has_new_price else previous.min_price,
            max_price=parsed.max_price if has_new_price else previous.max_price,
            gender=gender,
            promo_only=promo_only or previous.promo_only,
        )

    async def _handle_product_search(
        self,
        req: ChatbotMessageRequest,
        parsed: ParsedChatbotEntities,
        current_user: Optional[User],
        ncf_scores: Dict[str, float],
        context_product: Optional[Product],
        t0: float,
    ) -> ChatbotResponse:
        """Lọc bộ môn, loại hàng, giá và phân loại trước khi xếp hạng."""
        lang = req.language
        criteria = self._search_criteria(req, parsed, context_product)
        if not criteria.model_dump(exclude_none=True, exclude_defaults=True):
            if not has_phrase(parsed.norm_msg, RECOMMENDATION_TRIGGER_KEYWORDS):
                return self._handle_out_of_scope(lang, t0)

            uid_str = str(current_user.id) if current_user and current_user.id else ""
            recs = await recommendation_service.get_recommendations_for_user(
                user_id=uid_str, top_k=4, current_product_id=req.current_product_id
            )
            reply = (
                "Bạn có thể nhắn rõ **môn thể thao + tầm giá**, ví dụ *Giày chạy bộ dưới 1tr5*."
                if lang == "vi"
                else "Specify a **sport and budget**, for example *Running shoes under 1.5M VND*."
            )
            return ChatbotResponse(
                intent="fallback",
                reply=reply,
                products=[to_product_card(p) for p in recs if matches_available_options(p, None, None)],
                suggested_replies=["Tư vấn chọn size", "Mã giảm giá hôm nay"] if lang == "vi" else [
                    "Size advisor", "Today's promo codes"
                ],
                latency_ms=self._elapsed_ms(t0),
            )

        candidates = await chatbot_repository.find_search_candidates(
            sport_type=criteria.sport_type,
            product_type=criteria.product_type,
            allowed_genders=self._allowed_genders(criteria.gender),
            promo_only=criteria.promo_only,
        )
        now = datetime.now(timezone.utc)
        matching, chosen_variants = self._match_products(candidates, criteria, now)
        ranked_results = self._rank_and_deduplicate(
            matching, current_user, ncf_scores, criteria.sport_type, criteria.keyword
        )

        item = criteria.keyword or criteria.product_type
        if lang == "en":
            item = ITEM_KEYWORD_EN_LABELS.get(item, PRODUCT_TYPE_EN_LABELS.get(item, "gear"))
        labels = [f"**{item or 'sản phẩm'}**"]
        if criteria.sport_type:
            sport = SPORT_EN_LABELS.get(criteria.sport_type, criteria.sport_type) if lang == "en" else criteria.sport_type
            labels.append(f"**{sport}**")
        if criteria.size:
            labels.append(f"size **{criteria.size}**")
        if criteria.color:
            color = color_label(criteria.color, lang)
            labels.append(f"màu **{color}**" if lang == "vi" else f"color **{color}**")
        if criteria.min_price is not None and criteria.max_price is not None:
            labels.append(f"**{self._format_vnd(criteria.min_price, lang)} – {self._format_vnd(criteria.max_price, lang)}**")
        elif criteria.max_price is not None:
            modifier = "tối đa" if lang == "vi" else "up to"
            labels.append(f"{modifier} **{self._format_vnd(criteria.max_price, lang)}**")
        elif criteria.min_price is not None:
            modifier = "từ" if lang == "vi" else "from"
            labels.append(f"{modifier} **{self._format_vnd(criteria.min_price, lang)}**")
        if criteria.promo_only:
            labels.append("đang giảm giá" if lang == "vi" else "on sale")

        filters = " ".join(labels)
        if ranked_results:
            reply = f"Mình tìm thấy {filters} còn hàng:" if lang == "vi" else f"Here are in-stock options for {filters}:"
        elif lang == "vi":
            reply = f"Hiện chưa tìm thấy {filters} còn hàng. Bạn có thể thử đổi màu, size hoặc ngân sách."
        else:
            reply = f"No in-stock items match {filters}. Try a different color, size or budget."

        return ChatbotResponse(
            intent="product_search",
            reply=reply,
            products=[to_product_card(p, chosen_variants.get(id(p)), now=now) for p in ranked_results],
            search_context=criteria,
            suggested_replies=(
                ["Tư vấn chọn size", "Phụ kiện mua kèm", "Mã giảm giá hôm nay"]
                if lang == "vi"
                else ["Size advisor", "Matching accessories", "Today's promo codes"]
            ),
            latency_ms=self._elapsed_ms(t0),
        )

    async def process_message(
        self,
        req: ChatbotMessageRequest,
        current_user: Optional[User] = None,
    ) -> ChatbotResponse:
        """Điều phối 6 luồng tư vấn của Trợ lý AI KADY Sports."""
        t0 = time.perf_counter()
        lang = req.language
        parsed = parse_chatbot_message(req.message.strip(), req.preferred_gender)

        has_product_filter = bool(
            parsed.detected_sport or parsed.detected_product_type or parsed.specific_kw
            or parsed.requested_size or parsed.requested_color
            or parsed.min_price is not None or parsed.max_price is not None
        )
        explicit_voucher = has_phrase(
            parsed.norm_msg, ("voucher", "ma giam gia", "ma khuyen mai", "coupon", "code giam",
                              "promo code", "discount code", "promo codes", "discount codes", "ma freeship")
        )
        explicit_policy_question = has_phrase(
            parsed.norm_msg, ("phi ship", "tien ship", "cuoc phi", "tra cuu don", "kiem tra don",
                              "track order", "order status", "shipping fee", "freeship", "free shipping",
                              "doi tra", "hoan tien", "bao hanh", "return policy", "warranty")
        )
        if not explicit_voucher and (
            explicit_policy_question or (not has_product_filter and has_phrase(parsed.norm_msg, POLICY_INTENT_KEYWORDS))
        ):
            return self._handle_policy_info(parsed.norm_msg, lang, t0)

        if len(parsed.norm_msg.strip()) <= 18 and has_phrase(parsed.norm_msg, GREETING_KEYWORDS) and not has_product_filter:
            return self._handle_greeting(lang, current_user, t0)

        if explicit_voucher or (not has_product_filter and has_phrase(parsed.norm_msg, VOUCHER_INTENT_KEYWORDS)):
            return await self._handle_voucher_intent(lang, current_user, self._get_user_ncf_scores(current_user), t0)

        is_personal_ncf = has_phrase(parsed.norm_msg, PERSONAL_NCF_KEYWORDS) and not (
            parsed.detected_product_type or parsed.specific_kw or parsed.requested_size or parsed.requested_color
            or parsed.min_price is not None or parsed.max_price is not None or parsed.has_body_metrics
        )
        if is_personal_ncf:
            return await self._handle_personal_ncf(req, parsed.detected_sport, current_user, t0)

        context_product = (
            await chatbot_repository.find_context_product(req.current_product_id) if req.current_product_id else None
        )
        ncf_scores = self._get_user_ncf_scores(current_user)
        is_size_follow_up = req.size_context is not None and not has_product_filter and (
            parsed.body_metrics["explicit_gender"] is not None
        )
        is_size_advice = parsed.has_body_metrics or is_size_follow_up or (
            has_phrase(parsed.norm_msg, SIZE_INTENT_KEYWORDS) and not parsed.requested_size
            and parsed.min_price is None and parsed.max_price is None
        )
        if is_size_advice:
            return await self._handle_size_advice(
                parsed, lang, current_user, ncf_scores, context_product, t0, req.size_context, req.preferred_gender
            )

        if has_phrase(parsed.norm_msg, CROSS_SELL_INTENT_KEYWORDS):
            return await self._handle_cross_sell_intent(req, parsed, current_user, ncf_scores, context_product, t0)

        return await self._handle_product_search(req, parsed, current_user, ncf_scores, context_product, t0)


chatbot_service = ChatbotService()
