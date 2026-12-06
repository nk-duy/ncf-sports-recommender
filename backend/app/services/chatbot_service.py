import time
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from app.models.product import Product
from app.models.user import User
from app.repositories.chatbot_repository import chatbot_repository
from app.schemas.chatbot import (
    ChatbotMessageRequest,
    ChatbotResponse,
    ChatbotSizeAdvice,
    ChatbotVoucherCard,
)
from app.services.chatbot_nlu import (
    CROSS_SELL_INTENT_KEYWORDS,
    GREETING_KEYWORDS,
    ITEM_KEYWORD_EN_LABELS,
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
    compute_effective_price,
    has_phrase,
    has_size_in_stock,
    parse_chatbot_message,
    strip_accents,
    to_product_card,
)
from app.services.product_service import ProductService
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
            promo_bonus = 0.06 if (p.discount_percent or 0) > 0 else 0.0
            total_score = ncf_prob + sport_bonus + kw_bonus + rating_bonus + promo_bonus

            match_pct = min(
                99,
                max(84, int(84 + min(1.0, max(0.0, (total_score - 0.75) / 0.85)) * 15)),
            )
            reason = (
                f"Phù hợp sở thích của bạn ({p.sport_type})"
                if p.product_id in ncf_scores
                else f"Đề xuất nổi bật môn {p.sport_type or 'Thể thao'}"
            )
            p.ai_explanation = {
                "strategy": "chatbot_ncf_rerank",
                "ncf_score": round(ncf_prob, 3),
                "final_score": round(total_score, 3),
                "match_percent": match_pct,
                "reason": reason,
            }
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
    ) -> ChatbotResponse:
        """Luồng 1: Tư vấn chọn size quần áo / giày và lọc sản phẩm sẵn hàng đúng size."""
        if not parsed.has_body_metrics:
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
        gender = parsed.body_metrics["gender"]

        cloth_size: Optional[str] = None
        shoe_eu: Optional[str] = None
        shoe_us: Optional[str] = None
        notes: List[str] = []

        if height_cm is not None or weight_kg is not None:
            h = height_cm if height_cm is not None else (170.0 if gender == "nam" else 160.0)
            w = weight_kg if weight_kg is not None else (65.0 if gender == "nam" else 50.0)
            cloth_size, c_note = calculate_clothing_size(gender, h, w, lang)
            notes.append(c_note)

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
        target_product_type = "Quần áo" if cloth_size else "Giày dép"
        if cloth_size:
            target_size_tokens = ["XXL", "2XL"] if cloth_size == "XXL" else [cloth_size]
        else:
            base_eu = (shoe_eu or "").split(".")[0]
            target_size_tokens = list(dict.fromkeys([t for t in (shoe_eu, base_eu) if t]))

        target_sport = parsed.detected_sport or (context_product.sport_type if context_product else None)
        candidate_pool = await chatbot_repository.find_products_for_size_advice(
            product_type=target_product_type,
            allowed_genders=[primary_gender, "Unisex"],
            target_sport=target_sport,
        )

        exact_size_prods = [p for p in candidate_pool if has_size_in_stock(p, target_size_tokens)]
        exact_size_prods.sort(key=lambda p: 0 if p.gender == primary_gender else 1)

        other_in_stock_prods = [p for p in candidate_pool if not has_size_in_stock(p, target_size_tokens)]
        other_in_stock_prods.sort(key=lambda p: 0 if p.gender == primary_gender else 1)

        boosted_scores = dict(ncf_scores)
        for p in candidate_pool:
            base_sc = boosted_scores.get(p.product_id, 0.55)
            boosted_scores[p.product_id] = base_sc + (0.08 if p.gender == primary_gender else 0.0)

        ranked_exact = self._rank_and_deduplicate(
            exact_size_prods, current_user, boosted_scores, target_sport=target_sport, top_k=4
        )
        if len(ranked_exact) < 4 and other_in_stock_prods:
            ranked_fallback = self._rank_and_deduplicate(
                other_in_stock_prods, current_user, boosted_scores, target_sport=target_sport, top_k=4
            )
            ranked_prods = RecommendationService._filter_duplicate_recs(
                ranked_exact + ranked_fallback, 4
            )
        else:
            ranked_prods = ranked_exact

        parts_vi: List[str] = []
        parts_en: List[str] = []
        if cloth_size:
            parts_vi.append(f"trang phục **Size {cloth_size}** ({gender_label})")
            parts_en.append(f"apparel **Size {cloth_size}** ({gender_label})")
        if shoe_eu:
            parts_vi.append(f"giày thể thao **Size {shoe_eu} EU** (US {shoe_us})")
            parts_en.append(f"footwear **Size {shoe_eu} EU** (US {shoe_us})")

        reply = (
            f"Với số đo của bạn, KADY gợi ý bạn chọn {' và '.join(parts_vi)}. Dưới đây là các mẫu đang sẵn hàng phù hợp nhất với bạn:"
            if lang == "vi"
            else f"Based on your measurements, we recommend {' and '.join(parts_en)}. Here are top matching items in stock:"
        )
        return ChatbotResponse(
            intent="size_advice",
            reply=reply,
            size_advice=advice_obj,
            products=[to_product_card(p) for p in ranked_prods],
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
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        db_vouchers = await chatbot_repository.find_active_vouchers()
        voucher_cards: List[ChatbotVoucherCard] = []

        for v in db_vouchers:
            if v.valid_until and v.valid_until < now_utc:
                continue
            if v.usage_limit is not None and v.used_count >= v.usage_limit:
                continue
            min_ord = float(v.min_order_value or 0)
            if v.discount_type == "percent":
                desc = (
                    f"Giảm {int(v.discount_value)}% cho đơn từ {int(min_ord):,}đ".replace(",", ".")
                    if lang == "vi"
                    else f"{int(v.discount_value)}% off orders from {int(min_ord):,}đ"
                )
            elif v.discount_type == "freeship":
                desc = (
                    f"Miễn phí vận chuyển cho đơn từ {int(min_ord):,}đ".replace(",", ".")
                    if lang == "vi"
                    else f"Free shipping on orders from {int(min_ord):,}đ"
                )
            else:
                desc = (
                    f"Giảm trực tiếp {int(v.discount_value):,}đ cho đơn từ {int(min_ord):,}đ".replace(",", ".")
                    if lang == "vi"
                    else f"{int(v.discount_value):,}đ off orders from {int(min_ord):,}đ"
                )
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

        if not any(vc.code.upper() == "KADY10" for vc in voucher_cards):
            voucher_cards.insert(
                0,
                ChatbotVoucherCard(
                    code="KADY10",
                    discount_type="percent",
                    discount_value=10,
                    min_order_value=0,
                    max_discount=100000,
                    description=(
                        "Giảm 10% cho đơn hàng đầu tiên tại KADY Sports"
                        if lang == "vi"
                        else "10% off your first order at KADY Sports"
                    ),
                ),
            )

        raw_promo_prods = await chatbot_repository.find_discounted_products(limit=35)
        promo_prods = [
            p for p in raw_promo_prods if (ProductService._enforce_discount(p).discount_percent or 0) > 0
        ]
        top_promo = self._rank_and_deduplicate(promo_prods, current_user, ncf_scores, top_k=3)

        reply = (
            f"Hiện KADY Sports đang có **{len(voucher_cards[:4])} mã ưu đãi** sẵn sàng áp dụng! Bạn có thể bấm sao chép mã ngay bên dưới và kết hợp cùng các deal đang giảm sâu:"
            if lang == "vi"
            else f"KADY Sports currently has **{len(voucher_cards[:4])} active promo codes**! Copy any code below and pair it with our top discounted gear:"
        )
        return ChatbotResponse(
            intent="voucher",
            reply=reply,
            vouchers=voucher_cards[:4],
            products=[to_product_card(p) for p in top_promo],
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

    def _handle_policy_info(self, norm_msg: str, lang: str, t0: float) -> ChatbotResponse:
        """Luồng 5b: Giải đáp chính sách giao hàng, đổi trả, bảo hành, liên hệ và hướng dẫn tra cứu đơn hàng."""
        is_order_query = any(k in norm_msg for k in ("tra cuu don", "kiem tra don", "tinh trang don", "don hang cua toi", "track order", "order status"))
        is_shipping = any(k in norm_msg for k in ("phi ship", "tien ship", "cuoc phi", "van chuyen", "giao hang", "dong kiem", "shipping", "delivery", "bao lau nhan"))
        is_return_warranty = any(k in norm_msg for k in ("doi tra", "doi size", "hoan tien", "bao hanh", "return policy", "warranty"))

        if lang == "vi":
            if is_order_query:
                reply = (
                    "Để **tra cứu tình trạng đơn hàng**, bạn có thể mở mục **Tra cứu đơn** trên thanh menu (nhập mã đơn như `ORD-...` hoặc SĐT) hoặc xem trong **Tài khoản → Lịch sử mua hàng**.\n"
                    "• Nếu cần hỗ trợ gấp về vận đơn, gọi Hotline **1900 6868** (08:00 – 22:00)."
                )
            elif is_shipping and not is_return_warranty:
                reply = (
                    "**Chính sách Giao hàng & Đồng kiểm tại KADY Sports:**\n"
                    "• **Freeship toàn quốc** cho đơn từ **500.000đ** (499.000đ trở lên).\n"
                    "• **Nội thành TP.HCM & Hà Nội:** 25.000đ *(giao nhanh 2–4h hoặc trong ngày)*.\n"
                    "• **Tỉnh thành khác:** 30.000đ – 35.000đ *(1–4 ngày làm việc)*.\n"
                    "• Hỗ trợ **đồng kiểm mở hộp** kiểm tra đúng mẫu, đúng size trước khi thanh toán."
                )
            elif is_return_warranty:
                reply = (
                    "**Chính sách Đổi size & Bảo hành KADY Sports:**\n"
                    "• **Đổi size tận nhà 30 ngày:** Shipper mang size mới đến đổi trực tiếp tại cửa, sản phẩm còn nguyên tem mác & chưa sử dụng.\n"
                    "• **Bảo hành chính hãng:** Giày thể thao **6 tháng** (bung keo/sút chỉ/nứt đế), Vợt Cầu lông & Pickleball **3–6 tháng**, Quần áo **30 ngày**."
                )
            else:
                reply = (
                    "**Thông tin liên hệ & Chính sách KADY Sports:**\n"
                    "• **Địa chỉ:** 123 Đường Thể Thao, Quận 7, TP. Hồ Chí Minh\n"
                    "• **Hotline:** **1900 6868** (08:00 – 22:00 hàng ngày) • Email: `support@kady.vn`\n"
                    "• **Ưu đãi:** Freeship đơn từ 500.000đ • Đổi size tận nhà 30 ngày • Bảo hành lên đến 6 tháng."
                )
        else:
            if is_order_query:
                reply = (
                    "To **track your order**, visit **Track Order** in the top navigation bar (enter your order ID such as `ORD-...`) or check **My Account → Order History**.\n"
                    "• For urgent shipping inquiries, call Hotline **1900 6868** (08:00 – 22:00)."
                )
            elif is_shipping and not is_return_warranty:
                reply = (
                    "**KADY Sports Shipping & Open-Box Policy:**\n"
                    "• **Nationwide Free Shipping** on orders from **500,000đ**.\n"
                    "• **Inner HCMC & Hanoi:** 25,000đ *(2–4h express or same-day)*.\n"
                    "• **Other provinces:** 30,000đ – 35,000đ *(1–4 business days)*.\n"
                    "• **Open-box inspection** is supported before payment."
                )
            elif is_return_warranty:
                reply = (
                    "**KADY Sports Returns & Warranty:**\n"
                    "• **30-Day Doorstep Size Exchange:** Our courier delivers the replacement size directly to your door (unworn with original tags).\n"
                    "• **Official Warranty:** **6 months** for sports shoes, **3–6 months** for Badminton & Pickleball rackets, and **30 days** for apparel."
                )
            else:
                reply = (
                    "**KADY Sports Contact & Store Policies:**\n"
                    "• **HQ:** 123 Sports Blvd, District 7, Ho Chi Minh City\n"
                    "• **Hotline:** **1900 6868** (08:00 – 22:00 daily) • Email: `support@kady.vn`\n"
                    "• **Perks:** Free shipping from 500,000đ • 30-day doorstep size exchange • Up to 6-month warranty."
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

    async def _handle_product_search(
        self,
        req: ChatbotMessageRequest,
        parsed: ParsedChatbotEntities,
        current_user: Optional[User],
        ncf_scores: Dict[str, float],
        context_product: Optional[Product],
        t0: float,
    ) -> ChatbotResponse:
        """Luồng 6: Lọc sản phẩm đa tiêu chí (bộ môn, loại hàng, giới tính, giá) và xếp hạng lại bằng NCF."""
        lang = req.language
        is_promo_only = any(kw in parsed.norm_msg for kw in PROMO_ONLY_KEYWORDS)

        detected_sport = parsed.detected_sport
        if not detected_sport and context_product and any(
            w in parsed.norm_msg for w in ("tuong tu", "giong", "cung mon", "similar", "like this")
        ):
            detected_sport = context_product.sport_type

        effective_gender = parsed.body_metrics.get("explicit_gender") or req.preferred_gender
        allowed_genders: Optional[List[str]] = None
        if effective_gender in ("nam", "nu") and (
            parsed.detected_product_type == "Quần áo"
            or parsed.body_metrics.get("explicit_gender") is not None
        ):
            allowed_genders = ["Nam", "Unisex"] if effective_gender == "nam" else ["Nữ", "Unisex"]

        if (
            not detected_sport
            and not parsed.detected_product_type
            and not parsed.specific_kw
            and not parsed.requested_size
            and parsed.min_price is None
            and parsed.max_price is None
            and not is_promo_only
        ):
            is_asking_rec = has_phrase(parsed.norm_msg, RECOMMENDATION_TRIGGER_KEYWORDS) or len(
                parsed.norm_msg.strip()
            ) <= 4
            if not is_asking_rec:
                return self._handle_out_of_scope(lang, t0)

            uid_str = str(current_user.id) if current_user and getattr(current_user, "id", None) else ""
            recs = await recommendation_service.get_recommendations_for_user(
                user_id=uid_str,
                top_k=4,
                current_product_id=req.current_product_id,
            )
            reply = (
                "Mình đề xuất một số **gợi ý thông minh** nổi bật để bạn tham khảo nhé! Bạn cũng có thể nhắn rõ **môn thể thao + tầm giá** *(VD: Giày chạy bộ dưới 1tr5)* để mình lọc sát nhất."
                if lang == "vi"
                else "Here are some **Smart Picks** tailored for you! You can also specify a **sport + budget** *(e.g., Running shoes under 1.5M)* for exact filtering."
            )
            return ChatbotResponse(
                intent="fallback",
                reply=reply,
                products=[to_product_card(p) for p in recs],
                suggested_replies=(
                    ["Vợt Pickleball dưới 2 triệu", "Giày đá bóng tầm 1 triệu", "Tư vấn chọn size", "Mã giảm giá hôm nay"]
                    if lang == "vi"
                    else ["Pickleball paddles under 2M", "Football boots around 1M", "Size advisor", "Today's promo codes"]
                ),
                latency_ms=self._elapsed_ms(t0),
            )

        pool = await chatbot_repository.find_search_candidates(
            sport_type=detected_sport,
            product_type=parsed.detected_product_type,
            allowed_genders=allowed_genders,
            promo_only=is_promo_only,
            limit=200,
        )

        if parsed.specific_kw:
            kw_norm = strip_accents(parsed.specific_kw)
            kw_filtered = [
                p
                for p in pool
                if kw_norm in strip_accents(p.name)
                or kw_norm in strip_accents(" ".join(p.category or []))
            ]
            if kw_filtered:
                pool = kw_filtered

        size_relaxed = False
        if parsed.requested_size:
            size_tokens = (
                ["XXL", "2XL"]
                if parsed.requested_size == "XXL"
                else list(dict.fromkeys([parsed.requested_size, parsed.requested_size.split(".")[0]]))
            )
            size_filtered = [p for p in pool if has_size_in_stock(p, size_tokens)]
            if size_filtered:
                pool = size_filtered
            else:
                size_relaxed = True

        price_relaxed = False
        if parsed.min_price is not None or parsed.max_price is not None:
            price_filtered = [
                p
                for p in pool
                if (parsed.min_price is None or compute_effective_price(p) >= parsed.min_price)
                and (parsed.max_price is None or compute_effective_price(p) <= parsed.max_price)
            ]
            if price_filtered:
                pool = price_filtered
            else:
                price_relaxed = True
                target_anchor = parsed.max_price if parsed.max_price is not None else (parsed.min_price or 0.0)
                pool.sort(key=lambda p: abs(compute_effective_price(p) - target_anchor))
                pool = pool[:20]

        ranked_results = self._rank_and_deduplicate(
            pool,
            current_user,
            ncf_scores,
            target_sport=detected_sport,
            specific_keyword=parsed.specific_kw,
            top_k=4,
        )

        criteria_parts: List[str] = []
        if parsed.specific_kw:
            kw_label = (
                ITEM_KEYWORD_EN_LABELS.get(parsed.specific_kw, parsed.specific_kw)
                if lang == "en"
                else parsed.specific_kw
            )
            criteria_parts.append(f"**{kw_label}**")
        elif parsed.detected_product_type:
            ptype_label = (
                PRODUCT_TYPE_EN_LABELS.get(parsed.detected_product_type, parsed.detected_product_type.lower())
                if lang == "en"
                else parsed.detected_product_type.lower()
            )
            criteria_parts.append(f"**{ptype_label}**")
        else:
            criteria_parts.append("sản phẩm" if lang == "vi" else "gear")

        if detected_sport:
            sport_label = (
                SPORT_EN_LABELS.get(detected_sport, detected_sport)
                if lang == "en"
                else detected_sport
            )
            criteria_parts.append(
                f"môn **{sport_label}**" if lang == "vi" else f"for **{sport_label}**"
            )

        if parsed.requested_size and not size_relaxed:
            criteria_parts.append(f"size **{parsed.requested_size}**")

        if parsed.min_price is not None and parsed.max_price is not None:
            criteria_parts.append(
                f"tầm giá **{int(parsed.min_price):,}đ – {int(parsed.max_price):,}đ**".replace(",", ".")
                if lang == "vi"
                else f"priced **{int(parsed.min_price):,}đ – {int(parsed.max_price):,}đ**"
            )
        elif parsed.max_price is not None:
            criteria_parts.append(
                f"dưới **{int(parsed.max_price):,}đ**".replace(",", ".")
                if lang == "vi"
                else f"under **{int(parsed.max_price):,}đ**"
            )
        elif parsed.min_price is not None:
            criteria_parts.append(
                f"trên **{int(parsed.min_price):,}đ**".replace(",", ".")
                if lang == "vi"
                else f"over **{int(parsed.min_price):,}đ**"
            )

        criteria_str = " ".join(criteria_parts)
        if price_relaxed:
            reply = (
                f"Hiện chưa có mẫu khớp chính xác mức giá trên, nhưng mình tìm được các mẫu {criteria_parts[0]} **gần tầm giá nhất** và phù hợp với sở thích của bạn:"
                if lang == "vi"
                else f"No exact match in that strict price bracket, so here are the **closest-priced** {criteria_parts[0]} options matched to your preferences:"
            )
        elif size_relaxed and parsed.requested_size:
            reply = (
                f"Hiện mẫu {criteria_parts[0]} **size {parsed.requested_size}** tạm hết tồn kho chính xác, mình gợi ý trước các lựa chọn {criteria_str} gần nhất phù hợp với bạn:"
                if lang == "vi"
                else f"Exact **size {parsed.requested_size}** is currently out of stock for those filters, so here are the closest {criteria_str} picks matched for you:"
            )
        else:
            reply = (
                f"Mình đã chọn lọc Top {criteria_str} **phù hợp nhất** theo sở thích và đánh giá thực tế từ khách hàng:"
                if lang == "vi"
                else f"Here are the top {criteria_str} matched to your preferences and customer ratings:"
            )

        next_chips_vi = ["Tư vấn chọn size", "Phụ kiện mua kèm", "Mã giảm giá hôm nay"]
        if detected_sport and parsed.detected_product_type != "Phụ kiện":
            next_chips_vi[1] = f"Phụ kiện {detected_sport} mua kèm"

        return ChatbotResponse(
            intent="product_search",
            reply=reply,
            products=[to_product_card(p) for p in ranked_results],
            suggested_replies=(
                next_chips_vi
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

        context_product: Optional[Product] = None
        if req.current_product_id:
            context_product = await chatbot_repository.find_context_product(req.current_product_id)

        ncf_scores = self._get_user_ncf_scores(current_user)

        has_product_filter = bool(
            parsed.detected_sport
            or parsed.detected_product_type
            or parsed.specific_kw
            or parsed.requested_size
            or parsed.min_price is not None
            or parsed.max_price is not None
        )
        is_size_advice = parsed.has_body_metrics or (
            any(kw in parsed.norm_msg for kw in SIZE_INTENT_KEYWORDS) and not has_product_filter
        )
        if is_size_advice:
            return await self._handle_size_advice(
                parsed, lang, current_user, ncf_scores, context_product, t0
            )

        if any(kw in parsed.norm_msg for kw in POLICY_INTENT_KEYWORDS) and not has_product_filter:
            return self._handle_policy_info(parsed.norm_msg, lang, t0)

        if any(kw in parsed.norm_msg for kw in VOUCHER_INTENT_KEYWORDS):
            return await self._handle_voucher_intent(lang, current_user, ncf_scores, t0)

        if any(kw in parsed.norm_msg for kw in CROSS_SELL_INTENT_KEYWORDS):
            return await self._handle_cross_sell_intent(
                req, parsed, current_user, ncf_scores, context_product, t0
            )

        is_greeting = (
            len(parsed.norm_msg.strip()) <= 18
            and any(g in parsed.norm_msg for g in GREETING_KEYWORDS)
            and not has_product_filter
        )
        if is_greeting:
            return self._handle_greeting(lang, current_user, t0)

        is_personal_ncf = (
            any(kw in parsed.norm_msg for kw in PERSONAL_NCF_KEYWORDS)
            and parsed.min_price is None
            and parsed.max_price is None
            and not parsed.detected_product_type
            and not parsed.specific_kw
        )
        if is_personal_ncf:
            return await self._handle_personal_ncf(req, parsed.detected_sport, current_user, t0)

        return await self._handle_product_search(
            req, parsed, current_user, ncf_scores, context_product, t0
        )


chatbot_service = ChatbotService()
