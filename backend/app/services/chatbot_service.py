import re
import time
import unicodedata
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.models.product import Product
from app.models.user import User
from app.models.voucher import Voucher
from app.schemas.chatbot import (
    ChatbotMessageRequest,
    ChatbotProductCard,
    ChatbotResponse,
    ChatbotSizeAdvice,
    ChatbotVoucherCard,
)
from app.services.product_service import ProductService
from app.services.recommendation_service import RecommendationService, recommendation_service


def _strip_accents(text: str) -> str:
    """Chuẩn hóa chuỗi không dấu chữ thường để nhận diện từ khóa tiếng Việt dung sai dấu."""
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFD", text)
    return "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn").lower().strip()


NON_PRODUCT_HOMOGRAPHS: Tuple[str, ...] = (
    "tat ca",
    "quan tam",
    "lien quan",
    "tong quan",
    "khach quan",
    "chu quan",
    "binh thuong",
    "trung binh",
    "vo cung",
    "vo tinh",
)


def _sanitize_for_entity_match(norm_text: str) -> str:
    """Loại bỏ các cụm từ giao tiếp đồng âm không dấu (VD: 'quan tam', 'tat ca') trước khi bắt thực thể sản phẩm."""
    cleaned = norm_text
    for phrase in NON_PRODUCT_HOMOGRAPHS:
        cleaned = re.sub(rf"(?<![a-z0-9]){re.escape(phrase)}(?![a-z0-9])", " ", cleaned)
    return cleaned


def _has_phrase(norm_text: str, phrases: Tuple[str, ...]) -> bool:
    """Kiểm tra khớp nguyên từ/cụm từ (Word-boundary) để tránh bắt nhầm âm đuôi (VD: 'chao' chứa 'ao')."""
    for p in phrases:
        token = p.strip()
        if token and re.search(rf"(?<![a-z0-9]){re.escape(token)}(?![a-z0-9])", norm_text):
            return True
    return False


SPORT_ALIASES: List[Tuple[str, Tuple[str, ...]]] = [
    ("Pickleball", ("pickleball", "pickelball", "vot pickleball", "bong pickleball")),
    ("Cầu lông", ("cau long", "badminton", "vot cau long", "ong cau", "yonex", "lining", "victor")),
    ("Đá bóng", ("da bong", "bong da", "da banh", "football", "soccer", "san co", "thu mon", "futsal")),
    ("Chạy bộ", ("chay bo", "marathon", "jogging", "running", "trail", "chay trail")),
    ("Bóng chuyền", ("bong chuyen", "volleyball", "bang goi bong chuyen")),
    ("Gym & Fitness", ("gym", "fitness", "the hinh", "tap ta", "yoga", "pilates", "khang luc", "dumbbell")),
    ("Dã ngoại", ("da ngoai", "cam trai", "camping", "leo nui", "trekking", "hiking", "outdoor", "leu", "tui ngu")),
    ("Phụ kiện chung", ("phu kien chung", "binh nuoc the thao")),
]

PRODUCT_TYPE_ALIASES: List[Tuple[str, Tuple[str, ...]]] = [
    ("Giày dép", ("giay", "dep", "shoe", "shoes", "sneaker", "sneakers", "footwear", "cleats", "boots")),
    ("Quần áo", ("quan ao", "ao", "quan", "trang phuc", "do tap", "do bo", "shirt", "jersey", "short", "shorts", "hoodie", "jacket", "apparel")),
    ("Phụ kiện", ("phu kien", "balo", "tui", "bao vot", "tat", "vo", "bang goi", "bang tran", "bang co tay", "quan can", "binh nuoc", "gang tay", "mu", "non", "kinh", "day nhay", "accessories", "accessory", "bag", "backpack", "socks", "glove", "gloves")),
    ("Thiết bị", ("vot", "qua bong", "trai bong", "ong cau", "tham tap", "tham yoga", "ta tay", "luoi", "leu", "dem hoi", "racket", "rackets", "paddle", "paddles", "equipment")),
]

SPECIFIC_ITEM_KEYWORDS: List[Tuple[str, Tuple[str, ...]]] = [
    ("túi", ("balo", "tui dung", "tui the thao", "bao vot", "bag", "backpack")),
    ("băng", ("bang goi", "bang co tay", "bang bao ve", "bang tran", "quan can", "overgrip")),
    ("vợt", ("vot", "racket", "rackets", "paddle", "paddles")),
    ("giày", ("giay", "shoe", "shoes", "sneaker", "sneakers", "boots", "cleats")),
    ("áo", ("ao dau", "ao thun", "ao khoac", "ao tap", "ao", "shirt", "jersey", "jacket", "hoodie")),
    ("quần", ("quan dui", "quan short", "quan dai", "quan tap", "quan", "short", "shorts", "pant", "pants")),
    ("bóng", ("qua bong", "trai bong", "bong pickleball", "bong da", "bong chuyen")),
    ("tất", ("tat", "vo", "socks")),
    ("găng", ("gang tay", "glove", "gloves")),
    ("thảm", ("tham", "mat")),
    ("lều", ("leu", "cam trai", "tui ngu", "dem hoi")),
    ("mũ", ("mu", "non", "cap", "visor")),
    ("bình", ("binh nuoc", "bottle")),
]


def _parse_money_token(num_str: str, unit_str: str) -> float:
    clean_num = num_str.replace(",", ".").strip()
    val = float(clean_num)
    u = unit_str.lower().strip()
    if u in ("tr", "trieu", "củ", "cu", "m"):
        return val * 1_000_000
    if u in ("k", "nghin", "ngan"):
        return val * 1_000
    if val < 100:
        return val * 1_000_000
    if val < 1000:
        return val * 1_000
    return val


def _extract_price_range(raw_text: str) -> Tuple[Optional[float], Optional[float]]:
    """Trích xuất khoảng giá linh hoạt từ câu hỏi tự nhiên (VD: 'dưới 1tr5', 'từ 500k đến 2 triệu', 'tầm 800k')."""
    s = _strip_accents(raw_text)

    # Dạng ghép tiếng Việt phổ biến: 1tr5 -> 1.5tr, 2trieu3 -> 2.3tr
    s = re.sub(
        r"(\d+)\s*(?:tr|trieu|m)\s*(\d{1,2})\b",
        lambda m: f"{m.group(1)}.{m.group(2)}tr",
        s,
    )
    # Dạng số có dấu chấm phân cách hàng nghìn: 1.500.000 -> 1500000
    s = re.sub(r"(\d{1,3})\.(\d{3})\.(\d{3})", r"\1\2\3", s)
    s = re.sub(r"(\d{3})\.(\d{3})\b", r"\1\2", s)

    # 1. Khoảng từ X đến Y: "tu 500k den 1.5tr" hoặc "500k - 1.5tr"
    range_match = re.search(
        r"(?:tu|from)?\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)?\s*(?:den|toi|-|~|to)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)",
        s,
    )
    if range_match:
        u2 = range_match.group(4) or ""
        u1 = range_match.group(2) or u2
        p1 = _parse_money_token(range_match.group(1), u1)
        p2 = _parse_money_token(range_match.group(3), u2)
        return (min(p1, p2), max(p1, p2))

    # 2. Dưới X: "duoi 1.5tr", "nho hon 500k", "toi da 2tr", "< 1tr", "under 1m"
    under_match = re.search(
        r"(?:duoi|nho hon|thap hon|toi da|khong qua|do lai|tro xuong|<|<=|under|below|max)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)",
        s,
    )
    if under_match:
        return (None, _parse_money_token(under_match.group(1), under_match.group(2)))

    # 3. Trên X: "tren 1tr", "tu 800k tro len", "> 1tr", "over 1m"
    over_match = re.search(
        r"(?:tren|lon hon|cao hon|ít nhat|it nhat|>|>=|over|above|tu)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)(?:\s*tro len)?",
        s,
    )
    if over_match:
        return (_parse_money_token(over_match.group(1), over_match.group(2)), None)

    # 4. Khoảng / tầm X: "tam 1tr", "khoang 700k", "gia 500k"
    around_match = re.search(
        r"(?:tam|khoang|gia|gan|around|about)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)",
        s,
    )
    if around_match:
        mid = _parse_money_token(around_match.group(1), around_match.group(2))
        return (round(mid * 0.7), round(mid * 1.35))

    return (None, None)


def _extract_body_metrics(raw_text: str, default_gender: Optional[str] = None) -> Dict[str, Any]:
    """Trích xuất chiều cao (cm), cân nặng (kg), chiều dài bàn chân (cm) và giới tính."""
    s = _strip_accents(raw_text)
    explicit_gender: Optional[str] = None
    if _has_phrase(s, ("nu", "ban gai", "vo", "chi", "em gai", "female", "women", "woman", "girl")):
        explicit_gender = "nu"
    elif _has_phrase(s, ("nam", "anh", "ban trai", "chong", "male", "men", "man", "boy")):
        explicit_gender = "nam"

    gender = explicit_gender or (default_gender if default_gender in ("nam", "nu") else "nam")

    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    foot_cm: Optional[float] = None

    # Chiều cao dạng 1m72, 1.72m, 1m8
    m_height_meter = re.search(r"\b1\s*(?:m|[.,])\s*(\d{1,2})\s*(?:m)?\b", s)
    if m_height_meter:
        dec_part = m_height_meter.group(1)
        height_cm = 100.0 + (float(dec_part) * 10.0 if len(dec_part) == 1 else float(dec_part))
    else:
        m_height_cm = re.search(r"(?:cao\s*)?\b(1[4-9]\d|20\d)\s*(?:cm)?\b", s)
        if m_height_cm and ("cao" in s or "cm" in s):
            height_cm = float(m_height_cm.group(1))

    # Cân nặng dạng 68kg, nặng 65
    m_weight = re.search(r"(?:nang\s*|weight\s*)?\b([3-9]\d|1[0-2]\d)\s*(?:kg|ky|ki|kilo)\b", s)
    if m_weight:
        weight_kg = float(m_weight.group(1))
    else:
        m_weight_alt = re.search(r"nang\s+([3-9]\d|1[0-2]\d)\b", s)
        if m_weight_alt:
            weight_kg = float(m_weight_alt.group(1))

    # Chiều dài bàn chân dạng 25.5cm, chân 26cm (từ 21.5 đến 30.5 cm)
    m_foot = re.search(r"(?:chan|ban chan|dai|foot|length)?\s*\b(2[1-9](?:[.,]\d)?|30(?:[.,]\d)?)\s*cm\b", s)
    if m_foot:
        foot_cm = float(m_foot.group(1).replace(",", "."))

    return {
        "gender": gender,
        "explicit_gender": explicit_gender,
        "height_cm": height_cm,
        "weight_kg": weight_kg,
        "foot_cm": foot_cm,
    }


def _calculate_clothing_size(gender: str, height: float, weight: float, lang: str) -> Tuple[str, str]:
    if gender == "nam":
        if weight < 55 and height < 165:
            return ("S", "Ôm vừa vặn dáng người" if lang == "vi" else "Slim athletic fit")
        if weight <= 65 and height <= 172:
            return ("M", "Chuẩn phom thể thao Châu Á" if lang == "vi" else "Standard Asian athletic fit")
        if weight <= 75 and height <= 178:
            return ("L", "Thoải mái vận động cường độ cao" if lang == "vi" else "Comfortable active fit")
        if weight <= 85:
            return ("XL", "Rộng rãi, thoáng khí" if lang == "vi" else "Relaxed breathable fit")
        return ("XXL", "Phù hợp vóc dáng lớn / tập thể hình" if lang == "vi" else "Ideal for muscular / large build")

    if weight < 48 and height < 158:
        return ("S", "Tôn dáng thon gọn" if lang == "vi" else "Flattering slim fit")
    if weight <= 55 and height <= 165:
        return ("M", "Chuẩn phom thể thao nữ" if lang == "vi" else "Standard women's athletic fit")
    if weight <= 62 and height <= 170:
        return ("L", "Thoải mái vận động" if lang == "vi" else "Comfortable active fit")
    return ("XL", "Rộng rãi, dễ chịu" if lang == "vi" else "Relaxed comfortable fit")


def _calculate_shoe_size(cm: float) -> Tuple[str, str]:
    if cm <= 23.0:
        return ("37", "5.0")
    if cm <= 23.5:
        return ("38", "5.5")
    if cm <= 24.0:
        return ("39", "6.5")
    if cm <= 24.5:
        return ("40", "7.5")
    if cm <= 25.0:
        return ("40.5", "8.0")
    if cm <= 25.5:
        return ("41", "8.5")
    if cm <= 26.0:
        return ("42", "9.0")
    if cm <= 26.5:
        return ("42.5", "9.5")
    if cm <= 27.0:
        return ("43", "10.0")
    if cm <= 27.5:
        return ("44", "10.5")
    return ("45", "11.5")


def _to_product_card(p: Product, default_reason: Optional[str] = None) -> ChatbotProductCard:
    ProductService._enforce_discount(p)
    disc = int(p.discount_percent or 0)
    raw_price = float(p.price or 0.0)
    final_price = round(raw_price * (1.0 - disc / 100.0)) if disc > 0 else round(raw_price)
    ai_exp = p.ai_explanation or {}
    match_pct = int(ai_exp.get("match_percent") or 92)
    reason = ai_exp.get("reason") or default_reason
    return ChatbotProductCard(
        product_id=p.product_id,
        name=p.name,
        price=round(raw_price),
        discount_percent=disc,
        final_price=final_price,
        image_url=p.image_url,
        sport_type=p.sport_type,
        product_type=p.product_type,
        rating=round(float(p.rating or 4.6), 1),
        stock=int(p.stock if p.stock is not None else 20),
        sizes=list(p.sizes or []),
        colors=list(p.colors or []),
        match_percent=match_pct,
        ai_reason=reason,
    )


class ChatbotService:
    """
    Trợ lý AI Tư vấn Sản phẩm KADY Sports (Thuần nội bộ - Zero External API):
    Kết hợp bộ phân tích ngôn ngữ tự nhiên (NLU Tiếng Việt/Tiếng Anh) với
    mô hình học sâu NeuMF 32D, gợi ý bán kèm Cosine 32D, bảng quy đổi Size và kho MongoDB.
    """

    @staticmethod
    def _get_user_ncf_scores(user: Optional[User]) -> Dict[str, float]:
        if not user:
            return {}
        if not recommendation_service._load_model():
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
        interested_sports = set(user.interested_sports or []) if user else set()
        kw_norm = _strip_accents(specific_keyword) if specific_keyword else ""

        scored: List[Tuple[float, Product]] = []
        for p in candidates:
            ncf_prob = ncf_scores.get(p.product_id, 0.55)
            sport_bonus = 0.35 if (target_sport and p.sport_type == target_sport) else (
                0.20 if (p.sport_type in interested_sports) else 0.0
            )
            kw_bonus = 0.30 if (kw_norm and kw_norm in _strip_accents(p.name)) else 0.0
            rating_bonus = float(p.rating or 4.5) * 0.05
            promo_bonus = 0.06 if (p.discount_percent or 0) > 0 else 0.0
            total_score = ncf_prob + sport_bonus + kw_bonus + rating_bonus + promo_bonus

            match_pct = min(99, max(84, int(84 + min(1.0, max(0.0, (total_score - 0.75) / 0.85)) * 15)))
            reason = (
                f"Cá nhân hóa NCF 32D ({p.sport_type})"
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
        # Tuân thủ bắt buộc AGENTS.md: luôn qua _filter_duplicate_recs
        return RecommendationService._filter_duplicate_recs(ordered, top_k)

    async def process_message(
        self,
        req: ChatbotMessageRequest,
        current_user: Optional[User] = None,
    ) -> ChatbotResponse:
        t0 = time.perf_counter()
        lang = req.language
        raw_msg = req.message.strip()
        norm_msg = f" {_strip_accents(raw_msg)} "
        entity_msg = _sanitize_for_entity_match(norm_msg)

        # Nhận diện thực thể (Bộ môn, Loại sản phẩm, Từ khóa cụ thể, Giá, Số đo cơ thể)
        detected_sport: Optional[str] = None
        for sport_name, aliases in SPORT_ALIASES:
            if _has_phrase(entity_msg, aliases):
                detected_sport = sport_name
                break

        detected_product_type: Optional[str] = None
        for ptype_name, aliases in PRODUCT_TYPE_ALIASES:
            if _has_phrase(entity_msg, aliases):
                detected_product_type = ptype_name
                break

        specific_kw: Optional[str] = None
        for kw_label, aliases in SPECIFIC_ITEM_KEYWORDS:
            if _has_phrase(entity_msg, aliases):
                specific_kw = kw_label
                break

        min_price, max_price = _extract_price_range(raw_msg)
        body_metrics = _extract_body_metrics(raw_msg, default_gender=req.preferred_gender)
        has_body_metrics = any(
            body_metrics[k] is not None for k in ("height_cm", "weight_kg", "foot_cm")
        )

        # Kiểm tra ngữ cảnh sản phẩm đang mở nếu có
        context_product: Optional[Product] = None
        if req.current_product_id:
            context_product = await Product.find_one(
                {"product_id": req.current_product_id, "is_active": {"$ne": False}, "is_deleted": {"$ne": True}}
            )

        ncf_scores = self._get_user_ncf_scores(current_user)

        # =====================================================================
        # LUỒNG 1: TƯ VẤN CHỌN SIZE GIÀY / QUẦN ÁO
        # =====================================================================
        is_size_intent = has_body_metrics or any(
            kw in norm_msg
            for kw in ("chon size", "tu van size", "mac size", "di size", "mang size", "bang size", "kich co", "size gi", "size bao nhieu", "what size", "size guide", "size advisor")
        )
        if is_size_intent:
            height_cm = body_metrics["height_cm"]
            weight_kg = body_metrics["weight_kg"]
            foot_cm = body_metrics["foot_cm"]
            gender = body_metrics["gender"]

            if not has_body_metrics:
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
                    latency_ms=round((time.perf_counter() - t0) * 1000, 2),
                )

            cloth_size: Optional[str] = None
            shoe_eu: Optional[str] = None
            shoe_us: Optional[str] = None
            notes: List[str] = []

            if height_cm is not None or weight_kg is not None:
                h = height_cm if height_cm is not None else (170.0 if gender == "nam" else 160.0)
                w = weight_kg if weight_kg is not None else (65.0 if gender == "nam" else 50.0)
                cloth_size, c_note = _calculate_clothing_size(gender, h, w, lang)
                notes.append(c_note)

            if foot_cm is not None:
                shoe_eu, shoe_us = _calculate_shoe_size(foot_cm)
                notes.append(
                    "Nên cộng thêm 0.5 size nếu mang tất thể thao dày"
                    if lang == "vi"
                    else "Consider going +0.5 size up for thick cushioned sports socks"
                )

            gender_label = ("Nam" if gender == "nam" else "Nữ") if lang == "vi" else ("Men" if gender == "nam" else "Women")
            advice_obj = ChatbotSizeAdvice(
                gender_label=gender_label if cloth_size else None,
                clothing_size=cloth_size,
                shoe_eu=shoe_eu,
                shoe_us=shoe_us,
                note=" • ".join(notes),
            )

            # Lọc nghiêm ngặt theo đúng Giới tính (Nam/Unisex hoặc Nữ/Unisex), Nhóm sản phẩm và Tồn kho > 0
            primary_gender = "Nam" if gender == "nam" else "Nữ"
            allowed_genders = [primary_gender, "Unisex"]
            target_product_type = "Quần áo" if cloth_size else "Giày dép"

            if cloth_size:
                target_size_tokens = ["XXL", "2XL"] if cloth_size == "XXL" else [cloth_size]
            else:
                base_eu = (shoe_eu or "").split(".")[0]
                target_size_tokens = list(dict.fromkeys([t for t in (shoe_eu, base_eu) if t]))

            def _has_size_in_stock(prod: Product, tokens: List[str]) -> bool:
                upper_tokens = {t.strip().upper() for t in tokens if t}
                if not upper_tokens or (prod.stock or 0) <= 0:
                    return False
                if prod.variants:
                    sized_variants = [v for v in prod.variants if (v.size or "").strip()]
                    if sized_variants:
                        return any(
                            (v.size or "").strip().upper() in upper_tokens and (v.stock or 0) > 0
                            for v in sized_variants
                        )
                prod_sizes = {(s or "").strip().upper() for s in (prod.sizes or [])}
                return bool(prod_sizes & upper_tokens)

            strict_base_query: Dict[str, Any] = {
                "is_active": {"$ne": False},
                "is_hidden": {"$ne": True},
                "is_deleted": {"$ne": True},
                "stock": {"$gt": 0},
                "product_type": target_product_type,
                "gender": {"$in": allowed_genders},
            }

            target_sport_for_size = detected_sport or (context_product.sport_type if context_product else None)
            if target_sport_for_size:
                sport_query = {**strict_base_query, "sport_type": target_sport_for_size}
                candidate_pool = await Product.find(sport_query).limit(60).to_list()
                if len(candidate_pool) < 4:
                    extra_pool = await Product.find(strict_base_query).limit(60).to_list()
                    seen_ids = {p.product_id for p in candidate_pool}
                    candidate_pool.extend([p for p in extra_pool if p.product_id not in seen_ids])
            else:
                candidate_pool = await Product.find(strict_base_query).limit(80).to_list()

            # Ưu tiên tuyệt đối sản phẩm có sẵn đúng size vừa tư vấn và khớp giới tính chính trước Unisex
            exact_size_prods = [p for p in candidate_pool if _has_size_in_stock(p, target_size_tokens)]
            exact_size_prods.sort(key=lambda p: 0 if p.gender == primary_gender else 1)

            other_in_stock_prods = [p for p in candidate_pool if not _has_size_in_stock(p, target_size_tokens)]
            other_in_stock_prods.sort(key=lambda p: 0 if p.gender == primary_gender else 1)

            boosted_ncf_scores = dict(ncf_scores)
            for p in candidate_pool:
                base_sc = boosted_ncf_scores.get(p.product_id, 0.55)
                if p.gender == primary_gender:
                    base_sc += 0.08
                boosted_ncf_scores[p.product_id] = base_sc

            ranked_exact = self._rank_and_deduplicate(
                exact_size_prods, current_user, boosted_ncf_scores, target_sport=target_sport_for_size, top_k=4
            )
            if len(ranked_exact) < 4 and other_in_stock_prods:
                ranked_fallback = self._rank_and_deduplicate(
                    other_in_stock_prods, current_user, boosted_ncf_scores, target_sport=target_sport_for_size, top_k=4
                )
                ranked_prods = RecommendationService._filter_duplicate_recs(ranked_exact + ranked_fallback, 4)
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
                products=[_to_product_card(p) for p in ranked_prods],
                suggested_replies=(
                    ["Mã giảm giá hôm nay", "Gợi ý hợp gu tôi (NCF)", "Giày chạy bộ dưới 2 triệu"]
                    if lang == "vi"
                    else ["Today's promo codes", "Personalized NCF picks", "Running shoes under 2M"]
                ),
                latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        # =====================================================================
        # LUỒNG 2: SĂN MÃ GIẢM GIÁ / VOUCHER ĐANG HIỆU LỰC
        # =====================================================================
        is_voucher_intent = any(
            kw in norm_msg
            for kw in ("voucher", "ma giam gia", "ma khuyen mai", "coupon", "code giam", "uu dai", "freeship", "promo code", "discount code")
        )
        if is_voucher_intent:
            now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
            db_vouchers = await Voucher.find({"is_active": True}).to_list()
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

            # Đảm bảo luôn có mã KADY10 đặc trưng của cửa hàng nếu chưa có trong danh sách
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

            raw_promo_prods = await Product.find(
                {
                    "is_active": {"$ne": False},
                    "is_hidden": {"$ne": True},
                    "is_deleted": {"$ne": True},
                    "discount_percent": {"$gt": 0},
                }
            ).sort("-discount_percent").limit(35).to_list()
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
                products=[_to_product_card(p) for p in top_promo],
                suggested_replies=(
                    ["Gợi ý hợp gu tôi (NCF)", "Phụ kiện mua kèm giỏ hàng", "Tư vấn chọn size"]
                    if lang == "vi"
                    else ["Personalized NCF picks", "Cart cross-sell accessories", "Size advisor"]
                ),
                latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        # =====================================================================
        # LUỒNG 3: TƯ VẤN PHỤ KIỆN MUA KÈM (CROSS-SELL COSINE 32D)
        # =====================================================================
        is_cross_sell_intent = any(
            kw in norm_msg
            for kw in (
                "mua kem",
                "ban kem",
                "phu kien kem",
                "hop gio hang",
                "hop voi gio hang",
                "phu kien gio hang",
                "trong gio",
                "can mua them",
                "bo tro",
                "cross sell",
                "cross-sell",
                "go with my cart",
                "for my cart",
                "cart cross-sell",
                "cart accessories",
                "matching accessories",
            )
        )
        if is_cross_sell_intent:
            seed_ids = list(dict.fromkeys([pid for pid in req.cart_item_ids if pid]))
            if not seed_ids and context_product:
                seed_ids = [context_product.product_id]

            if seed_ids:
                cross_prods = await recommendation_service.get_cross_sell_recommendations(
                    cart_item_ids=seed_ids, top_k=4
                )
                reply = (
                    "Dựa trên **độ tương đồng góc Cosine không gian nhúng NCF 32 chiều** từ sản phẩm bạn đã chọn, đây là các phụ kiện bổ trợ ăn ý nhất:"
                    if lang == "vi"
                    else "Computed via **32D NCF Cosine Similarity** from your selected items, here are the best complementary accessories:"
                )
                return ChatbotResponse(
                    intent="cross_sell",
                    reply=reply,
                    products=[_to_product_card(p) for p in cross_prods],
                    suggested_replies=(
                        ["Mã giảm giá hôm nay", "Tư vấn chọn size", "Gợi ý hợp gu tôi (NCF)"]
                        if lang == "vi"
                        else ["Today's promo codes", "Size advisor", "Personalized NCF picks"]
                    ),
                    latency_ms=round((time.perf_counter() - t0) * 1000, 2),
                )

            # Nếu giỏ hàng đang trống -> gợi ý top phụ kiện theo môn hoặc NCF
            acc_query: Dict[str, Any] = {
                "is_active": {"$ne": False},
                "is_hidden": {"$ne": True},
                "is_deleted": {"$ne": True},
                "product_type": "Phụ kiện",
            }
            if detected_sport:
                acc_query["sport_type"] = detected_sport
            acc_prods = await Product.find(acc_query).limit(40).to_list()
            ranked_acc = self._rank_and_deduplicate(
                acc_prods, current_user, ncf_scores, target_sport=detected_sport, top_k=4
            )
            reply = (
                "Giỏ hàng của bạn hiện đang trống, mình gợi ý trước các **phụ kiện thể thao thiết yếu** được đánh giá cao nhất nhé! Khi bạn thêm vợt hoặc giày vào giỏ, mình sẽ tự động đo Cosine 32D để gợi ý phụ kiện đồng bộ."
                if lang == "vi"
                else "Your cart is currently empty — here are our top-rated **essential sports accessories**! Once you add shoes or rackets to your cart, I'll compute 32D Cosine cross-sell matches automatically."
            )
            return ChatbotResponse(
                intent="cross_sell",
                reply=reply,
                products=[_to_product_card(p) for p in ranked_acc],
                suggested_replies=(
                    ["Vợt Pickleball dưới 2 triệu", "Giày chạy bộ êm chân", "Mã giảm giá hôm nay"]
                    if lang == "vi"
                    else ["Pickleball paddles under 2M", "Cushioned running shoes", "Today's promo codes"]
                ),
                latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        # =====================================================================
        # LUỒNG 4: CHÀO HỎI / HỎI TỔNG QUÁT
        # =====================================================================
        is_greeting = (
            len(norm_msg.strip()) <= 18
            and any(
                g in norm_msg
                for g in (" xin chao ", " chao ", " hello ", " hi ", " hey ", " shop oi ", " ad oi ", " tu van giup ")
            )
            and not detected_sport
            and not detected_product_type
            and min_price is None
            and max_price is None
        )
        if is_greeting:
            user_label = (current_user.full_name or current_user.username) if current_user else None
            if lang == "vi":
                greet_prefix = f"Xin chào **{user_label}**! " if user_label else "Xin chào bạn! "
                reply = (
                    f"{greet_prefix}Mình là **Trợ lý AI KADY Sports** (vận hành bởi mô hình học sâu **NeuMF 32D**).\n"
                    "Mình có thể tư vấn nhanh cho bạn:\n"
                    "• Tìm giày, vợt, quần áo theo **bộ môn & tầm giá**\n"
                    "• Đề xuất **cá nhân hóa hợp gu** của riêng bạn\n"
                    "• Tính **Size chuẩn** & săn **Mã giảm giá**"
                )
            else:
                greet_prefix = f"Hello **{user_label}**! " if user_label else "Hello there! "
                reply = (
                    f"{greet_prefix}I'm the **KADY Sports AI Advisor** (powered by **32D NeuMF**).\n"
                    "I can help you with:\n"
                    "• Finding gear by **sport, category & budget**\n"
                    "• **Personalized NCF** recommendations\n"
                    "• **Size calculation** & active **Promo codes**"
                )
            return ChatbotResponse(
                intent="greeting",
                reply=reply,
                suggested_replies=(
                    [
                        "✨ Gợi ý hợp gu tôi (NCF)",
                        "🏸 Vợt cầu lông dưới 2 triệu",
                        "📏 Tư vấn chọn size",
                        "🎁 Mã giảm giá hôm nay",
                    ]
                    if lang == "vi"
                    else [
                        "✨ Personalized NCF picks",
                        "🏸 Badminton rackets under 2M",
                        "📏 Size advisor",
                        "🎁 Active promo codes",
                    ]
                ),
                latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        # =====================================================================
        # LUỒNG 5: GỢI Ý CÁ NHÂN HÓA THUẦN NCF (KHI KHÔNG RÀNG BUỘC GIÁ/LOẠI CỤ THỂ)
        # =====================================================================
        is_personal_ncf = (
            any(
                kw in norm_msg
                for kw in ("hop gu", "phu hop voi toi", "danh rieng cho toi", "goi y cho toi", "goi y cho minh", "de xuat cho toi", "ncf", "for me", "my style", "personalized")
            )
            and min_price is None
            and max_price is None
            and not detected_product_type
            and not specific_kw
        )
        if is_personal_ncf:
            uid_str = str(current_user.id) if current_user and getattr(current_user, "id", None) else ""
            recs = await recommendation_service.get_recommendations_for_user(
                user_id=uid_str,
                top_k=4,
                current_product_id=req.current_product_id,
                sport_type=detected_sport,
            )
            sport_note = f" môn **{detected_sport}**" if detected_sport else ""
            reply = (
                f"Dựa trên mô hình học sâu **NeuMF 32D kết hợp Hồ sơ thị hiếu 512D**, đây là Top sản phẩm{sport_note} có độ tương thích cao nhất dành cho bạn:"
                if lang == "vi"
                else f"Powered by our **32D NeuMF + 512D Visual Taste** model, here are your highest-affinity picks:"
            )
            return ChatbotResponse(
                intent="personal_ncf",
                reply=reply,
                products=[_to_product_card(p) for p in recs],
                suggested_replies=(
                    ["Phụ kiện mua kèm giỏ hàng", "Tư vấn chọn size", "Mã giảm giá hôm nay"]
                    if lang == "vi"
                    else ["Cart cross-sell accessories", "Size advisor", "Today's promo codes"]
                ),
                latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        # =====================================================================
        # LUỒNG 6: TÌM KIẾM & TƯ VẤN SẢN PHẨM ĐA TIÊU CHÍ + XẾP HẠNG LẠI BẰNG NCF
        # =====================================================================
        is_promo_only = any(kw in norm_msg for kw in ("giam gia", "khuyen mai", "dang sale", "on sale", "gia re"))

        base_query: Dict[str, Any] = {
            "is_active": {"$ne": False},
            "is_hidden": {"$ne": True},
            "is_deleted": {"$ne": True},
            "stock": {"$gt": 0},
        }
        if detected_sport:
            base_query["sport_type"] = detected_sport
        elif context_product and any(w in norm_msg for w in ("tuong tu", "giong", "cung mon", "similar", "like this")):
            detected_sport = context_product.sport_type
            if detected_sport:
                base_query["sport_type"] = detected_sport

        if detected_product_type:
            base_query["product_type"] = detected_product_type

        effective_gender = body_metrics.get("explicit_gender") or req.preferred_gender
        if effective_gender in ("nam", "nu") and (
            detected_product_type == "Quần áo" or body_metrics.get("explicit_gender") is not None
        ):
            base_query["gender"] = {
                "$in": ["Nam", "Unisex"] if effective_gender == "nam" else ["Nữ", "Unisex"]
            }

        if is_promo_only:
            base_query["discount_percent"] = {"$gt": 0}

        pool = await Product.find(base_query).limit(200).to_list()

        # Lọc theo từ khóa mặt hàng chi tiết (vợt, bóng, balo, băng gối...) nếu có
        if specific_kw:
            kw_norm = _strip_accents(specific_kw)
            kw_filtered = [
                p for p in pool
                if kw_norm in _strip_accents(p.name)
                or kw_norm in _strip_accents(" ".join(p.category or []))
            ]
            if kw_filtered:
                pool = kw_filtered

        # Lọc theo giá thực tế sau chiết khấu
        price_relaxed = False
        if min_price is not None or max_price is not None:
            def _eff_price(prod: Product) -> float:
                ProductService._enforce_discount(prod)
                d = int(prod.discount_percent or 0)
                return float(prod.price or 0) * (1.0 - d / 100.0) if d > 0 else float(prod.price or 0)

            price_filtered = [
                p for p in pool
                if (min_price is None or _eff_price(p) >= min_price)
                and (max_price is None or _eff_price(p) <= max_price)
            ]
            if price_filtered:
                pool = price_filtered
            else:
                price_relaxed = True
                target_anchor = max_price if max_price is not None else (min_price or 0.0)
                pool.sort(key=lambda p: abs(_eff_price(p) - target_anchor))
                pool = pool[:20]

        # Nếu câu hỏi quá chung chưa khớp bộ lọc nào -> dùng gợi ý NCF cá nhân hóa
        if not detected_sport and not detected_product_type and not specific_kw and min_price is None and max_price is None and not is_promo_only:
            uid_str = str(current_user.id) if current_user and getattr(current_user, "id", None) else ""
            recs = await recommendation_service.get_recommendations_for_user(
                user_id=uid_str,
                top_k=4,
                current_product_id=req.current_product_id,
            )
            reply = (
                "Mình đề xuất một số sản phẩm thể thao nổi bật được xếp hạng bởi mô hình **NCF 32D** cho bạn tham khảo nhé! Bạn cũng có thể nhắn rõ **môn thể thao + tầm giá** *(VD: Giày chạy bộ dưới 1tr5)* để mình lọc sát nhất."
                if lang == "vi"
                else "Here are top-ranked **32D NCF** sports picks for you! You can also specify a **sport + budget** *(e.g., Running shoes under 1.5M)* for exact filtering."
            )
            return ChatbotResponse(
                intent="fallback",
                reply=reply,
                products=[_to_product_card(p) for p in recs],
                suggested_replies=(
                    ["Vợt Pickleball dưới 2 triệu", "Giày đá bóng tầm 1 triệu", "Tư vấn chọn size", "Mã giảm giá hôm nay"]
                    if lang == "vi"
                    else ["Pickleball paddles under 2M", "Football boots around 1M", "Size advisor", "Today's promo codes"]
                ),
                latency_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        ranked_results = self._rank_and_deduplicate(
            pool,
            current_user,
            ncf_scores,
            target_sport=detected_sport,
            specific_keyword=specific_kw,
            top_k=4,
        )

        # Xây dựng câu phản hồi tư vấn tự nhiên
        criteria_parts: List[str] = []
        if specific_kw:
            criteria_parts.append(f"**{specific_kw}**")
        elif detected_product_type:
            criteria_parts.append(f"**{detected_product_type.lower()}**")
        else:
            criteria_parts.append("sản phẩm" if lang == "vi" else "gear")

        if detected_sport:
            criteria_parts.append(f"môn **{detected_sport}**" if lang == "vi" else f"for **{detected_sport}**")

        if min_price is not None and max_price is not None:
            criteria_parts.append(
                f"tầm giá **{int(min_price):,}đ – {int(max_price):,}đ**".replace(",", ".")
                if lang == "vi"
                else f"priced **{int(min_price):,}đ – {int(max_price):,}đ**"
            )
        elif max_price is not None:
            criteria_parts.append(
                f"dưới **{int(max_price):,}đ**".replace(",", ".")
                if lang == "vi"
                else f"under **{int(max_price):,}đ**"
            )
        elif min_price is not None:
            criteria_parts.append(
                f"trên **{int(min_price):,}đ**".replace(",", ".")
                if lang == "vi"
                else f"over **{int(min_price):,}đ**"
            )

        criteria_str = " ".join(criteria_parts)
        if price_relaxed:
            reply = (
                f"Hiện chưa có mẫu khớp chính xác mức giá trên, nhưng mình tìm được các mẫu {criteria_parts[0]} **gần tầm giá nhất** và được xếp hạng ưu tiên theo điểm **NCF** cho bạn:"
                if lang == "vi"
                else "No exact match in that strict price bracket, so here are the **closest-priced options** ranked by **NCF** affinity:"
            )
        else:
            reply = (
                f"Mình đã chọn lọc Top {criteria_str} phù hợp nhất (ưu tiên theo điểm tương thích **NeuMF 32D** và đánh giá thực tế):"
                if lang == "vi"
                else f"Here are the best {criteria_str} ranked by **32D NeuMF** affinity and customer ratings:"
            )

        next_chips_vi = ["Tư vấn chọn size", "Phụ kiện mua kèm", "Mã giảm giá hôm nay"]
        if detected_sport and detected_product_type != "Phụ kiện":
            next_chips_vi[1] = f"Phụ kiện {detected_sport} mua kèm"

        return ChatbotResponse(
            intent="product_search",
            reply=reply,
            products=[_to_product_card(p) for p in ranked_results],
            suggested_replies=(
                next_chips_vi
                if lang == "vi"
                else ["Size advisor", "Matching accessories", "Today's promo codes"]
            ),
            latency_ms=round((time.perf_counter() - t0) * 1000, 2),
        )


chatbot_service = ChatbotService()
