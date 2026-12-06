from dataclasses import dataclass
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple

from app.models.product import Product
from app.schemas.chatbot import ChatbotProductCard
from app.services.product_service import ProductService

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
    (
        "Quần áo",
        (
            "quan ao", "ao", "quan", "trang phuc", "do tap", "do bo",
            "shirt", "jersey", "short", "shorts", "hoodie", "jacket", "apparel",
        ),
    ),
    (
        "Phụ kiện",
        (
            "phu kien", "balo", "tui", "bao vot", "tat", "vo", "bang goi", "bang tran",
            "bang co tay", "quan can", "binh nuoc", "gang tay", "mu", "non", "kinh",
            "day nhay", "accessories", "accessory", "bag", "backpack", "socks", "glove", "gloves",
        ),
    ),
    (
        "Thiết bị",
        (
            "vot", "qua bong", "trai bong", "ong cau", "tham tap", "tham yoga",
            "ta tay", "luoi", "leu", "dem hoi", "racket", "rackets", "paddle", "paddles", "equipment",
        ),
    ),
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

SIZE_INTENT_KEYWORDS: Tuple[str, ...] = (
    "chon size", "tu van size", "mac size", "di size", "mang size",
    "bang size", "kich co", "size gi", "size bao nhieu",
    "what size", "size guide", "size advisor",
)

VOUCHER_INTENT_KEYWORDS: Tuple[str, ...] = (
    "voucher", "ma giam gia", "ma khuyen mai", "coupon", "code giam",
    "uu dai", "freeship", "promo code", "discount code",
)

CROSS_SELL_INTENT_KEYWORDS: Tuple[str, ...] = (
    "mua kem", "ban kem", "phu kien kem", "hop gio hang", "hop voi gio hang",
    "phu kien gio hang", "trong gio", "can mua them", "bo tro", "cross sell",
    "cross-sell", "go with my cart", "for my cart", "cart cross-sell",
    "cart accessories", "matching accessories",
)

GREETING_KEYWORDS: Tuple[str, ...] = (
    " xin chao ", " chao ", " hello ", " hi ", " hey ", " shop oi ", " ad oi ", " tu van giup ",
)

PERSONAL_NCF_KEYWORDS: Tuple[str, ...] = (
    "hop gu", "phu hop voi toi", "danh rieng cho toi", "danh rieng cho ban",
    "goi y cho toi", "goi y cho minh", "goi y danh cho ban", "goi y thong minh",
    "de xuat cho toi", "ncf", "for me", "for you", "my style", "personalized", "smart picks",
)

PROMO_ONLY_KEYWORDS: Tuple[str, ...] = ("giam gia", "khuyen mai", "dang sale", "on sale", "gia re")

POLICY_INTENT_KEYWORDS: Tuple[str, ...] = (
    "phi ship", "tien ship", "cuoc phi", "van chuyen", "giao hang",
    "bao lau nhan", "dong kiem", "doi tra", "doi size", "hoan tien",
    "bao hanh", "chinh sach", "dieu khoan", "bao mat",
    "dia chi", "o dau", "chi nhanh", "cua hang", "lien he", "hotline",
    "so dien thoai", "tra cuu don", "kiem tra don", "tinh trang don",
    "don hang cua toi", "shipping", "delivery", "return policy",
    "warranty", "store address", "contact", "track order", "order status",
)

RECOMMENDATION_TRIGGER_KEYWORDS: Tuple[str, ...] = (
    "goi y", "tu van", "de xuat", "nen mua", "mua gi", "san pham",
    "noi bat", "ban chay", "xu huong", "pho bien", "trending",
    "recommend", "suggest", "suggestion", "best seller", "popular",
    "product", "gear", "show me", "find",
)

SPORT_EN_LABELS: Dict[str, str] = {
    "Pickleball": "Pickleball",
    "Cầu lông": "Badminton",
    "Đá bóng": "Football",
    "Chạy bộ": "Running",
    "Bóng chuyền": "Volleyball",
    "Gym & Fitness": "Gym & Fitness",
    "Dã ngoại": "Outdoor & Camping",
    "Phụ kiện chung": "General Accessories",
}

PRODUCT_TYPE_EN_LABELS: Dict[str, str] = {
    "Giày dép": "footwear",
    "Quần áo": "apparel",
    "Phụ kiện": "accessories",
    "Thiết bị": "equipment",
}

ITEM_KEYWORD_EN_LABELS: Dict[str, str] = {
    "túi": "bags & backpacks",
    "băng": "supports & grips",
    "vợt": "rackets & paddles",
    "giày": "shoes",
    "áo": "shirts & jerseys",
    "quần": "shorts & pants",
    "bóng": "balls",
    "tất": "socks",
    "găng": "gloves",
    "thảm": "mats",
    "lều": "tents & camping gear",
    "mũ": "caps & hats",
    "bình": "water bottles",
}


@dataclass(frozen=True)
class ParsedChatbotEntities:
    """Kết quả phân tích NLU từ câu hỏi tự nhiên của khách hàng."""

    norm_msg: str
    detected_sport: Optional[str]
    detected_product_type: Optional[str]
    specific_kw: Optional[str]
    requested_size: Optional[str]
    min_price: Optional[float]
    max_price: Optional[float]
    body_metrics: Dict[str, Any]
    has_body_metrics: bool


def strip_accents(text: str) -> str:
    """Chuẩn hóa chuỗi không dấu chữ thường để nhận diện từ khóa tiếng Việt dung sai dấu."""
    if not text:
        return ""
    text = text.replace("đ", "d").replace("Đ", "D")
    normalized = unicodedata.normalize("NFD", text)
    return "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn").lower().strip()


def sanitize_for_entity_match(norm_text: str) -> str:
    """Loại bỏ cụm từ giao tiếp đồng âm không dấu (VD: 'quan tam', 'tat ca') trước khi bắt thực thể."""
    cleaned = norm_text
    for phrase in NON_PRODUCT_HOMOGRAPHS:
        cleaned = re.sub(rf"(?<![a-z0-9]){re.escape(phrase)}(?![a-z0-9])", " ", cleaned)
    return cleaned


def has_phrase(norm_text: str, phrases: Tuple[str, ...]) -> bool:
    """Kiểm tra khớp nguyên từ/cụm từ (word-boundary) tránh bắt nhầm âm đuôi (VD: 'chao' chứa 'ao')."""
    for p in phrases:
        token = p.strip()
        if token and re.search(rf"(?<![a-z0-9]){re.escape(token)}(?![a-z0-9])", norm_text):
            return True
    return False


def _match_alias(entity_text: str, alias_table: List[Tuple[str, Tuple[str, ...]]]) -> Optional[str]:
    for canonical, aliases in alias_table:
        if has_phrase(entity_text, aliases):
            return canonical
    return None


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


def extract_price_range(raw_text: str) -> Tuple[Optional[float], Optional[float]]:
    """Trích xuất khoảng giá linh hoạt từ câu hỏi tự nhiên (VD: 'dưới 1tr5', 'từ 500k đến 2 triệu')."""
    s = strip_accents(raw_text)
    s = re.sub(r"(\d+)\s*(?:tr|trieu|m)\s*(\d{1,2})\b", lambda m: f"{m.group(1)}.{m.group(2)}tr", s)
    s = re.sub(r"(\d{1,3})\.(\d{3})\.(\d{3})", r"\1\2\3", s)
    s = re.sub(r"(\d{3})\.(\d{3})\b", r"\1\2", s)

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

    under_match = re.search(
        r"(?:duoi|nho hon|thap hon|toi da|khong qua|do lai|tro xuong|<|<=|under|below|max)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)",
        s,
    )
    if under_match:
        return (None, _parse_money_token(under_match.group(1), under_match.group(2)))

    over_match = re.search(
        r"(?:tren|lon hon|cao hon|ít nhat|it nhat|>|>=|over|above|tu)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)(?:\s*tro len)?",
        s,
    )
    if over_match:
        return (_parse_money_token(over_match.group(1), over_match.group(2)), None)

    around_match = re.search(
        r"(?:tam|khoang|gia|gan|around|about)\s*(\d+(?:[.,]\d+)?)\s*(tr|trieu|m|k|nghin|ngan|d|dong|vnd)",
        s,
    )
    if around_match:
        mid = _parse_money_token(around_match.group(1), around_match.group(2))
        return (round(mid * 0.7), round(mid * 1.35))

    return (None, None)


def extract_requested_size(raw_text: str) -> Optional[str]:
    """Trích xuất kích cỡ sản phẩm có sẵn trong câu tìm kiếm (VD: 'size 42', 'cỡ M', 'size XL')."""
    s = strip_accents(raw_text)
    m = re.search(
        r"\b(?:size|co)\s*(3[5-9](?:[.,]5)?|4[0-6](?:[.,]5)?|xxs|xs|xxl|2xl|xl|s|m|l)\b",
        s,
    )
    if not m:
        return None
    val = m.group(1).replace(",", ".").upper()
    return "XXL" if val == "2XL" else val


def extract_body_metrics(raw_text: str, default_gender: Optional[str] = None) -> Dict[str, Any]:
    """Trích xuất chiều cao (cm), cân nặng (kg), chiều dài bàn chân (cm) và giới tính an toàn."""
    raw_lower = (raw_text or "").lower()
    s = strip_accents(raw_text)
    explicit_gender: Optional[str] = None

    # Ưu tiên dấu tiếng Việt chính xác & cụm ngữ cảnh rõ ràng để tránh nhầm 'vớ' thành 'vợ', 'ảnh' thành 'anh'
    has_female_accent = bool(re.search(r"(?<![\w])(nữ|vợ|chị|bạn gái|em gái)(?![\w])", raw_lower))
    has_male_accent = bool(re.search(r"(?<![\w])(chồng|bạn trai)(?![\w])", raw_lower))

    if has_female_accent or has_phrase(
        s,
        (
            "cho nu", "do nu", "giay nu", "ao nu", "quan nu", "phu nu",
            "ban gai", "em gai", "chi em", "cho vo", "tang vo",
            "female", "women", "woman", "girl", "womens",
        ),
    ):
        explicit_gender = "nu"
    elif has_male_accent or has_phrase(
        s,
        (
            "cho nam", "do nam", "giay nam", "ao nam", "quan nam",
            "ban trai", "cho chong", "tang chong",
            "male", "men", "man", "boy", "mens",
        ),
    ):
        explicit_gender = "nam"

    gender = explicit_gender or (default_gender if default_gender in ("nam", "nu") else "nam")

    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    foot_cm: Optional[float] = None

    m_height_meter = re.search(r"\b1\s*(?:m|[.,])\s*(\d{1,2})\s*(?:m)?\b", s)
    if m_height_meter:
        dec_part = m_height_meter.group(1)
        height_cm = 100.0 + (float(dec_part) * 10.0 if len(dec_part) == 1 else float(dec_part))
    else:
        m_height_cm = re.search(r"(?:cao\s*)?\b(1[4-9]\d|20\d)\s*(?:cm)?\b", s)
        if m_height_cm and ("cao" in s or "cm" in s):
            height_cm = float(m_height_cm.group(1))

    m_weight = re.search(r"(?:nang\s*|weight\s*)?\b([3-9]\d|1[0-2]\d)\s*(?:kg|ky|ki|kilo)\b", s)
    if m_weight:
        weight_kg = float(m_weight.group(1))
    else:
        m_weight_alt = re.search(r"nang\s+([3-9]\d|1[0-2]\d)\b", s)
        if m_weight_alt:
            weight_kg = float(m_weight_alt.group(1))

    m_foot = re.search(r"(?:chan|ban chan|dai|foot|length)?\s*\b(2[1-9](?:[.,]\d)?|30(?:[.,]\d)?)\s*cm\b", s)
    if m_foot:
        foot_cm = float(m_foot.group(1).replace(",", "."))

    # Nếu tin nhắn có số đo cơ thể và người dùng gõ 'nam'/'nu'/'anh'/'chi' không dấu rõ ràng
    if explicit_gender is None and (height_cm is not None or weight_kg is not None or foot_cm is not None):
        if has_phrase(s, ("nu", "chi")):
            explicit_gender = "nu"
            gender = "nu"
        elif has_phrase(s, ("nam", "anh")):
            explicit_gender = "nam"
            gender = "nam"

    return {
        "gender": gender,
        "explicit_gender": explicit_gender,
        "height_cm": height_cm,
        "weight_kg": weight_kg,
        "foot_cm": foot_cm,
    }


def parse_chatbot_message(raw_msg: str, preferred_gender: Optional[str]) -> ParsedChatbotEntities:
    """Phân tích đồng thời toàn bộ thực thể từ tin nhắn người dùng."""
    norm_msg = f" {strip_accents(raw_msg)} "
    entity_msg = sanitize_for_entity_match(norm_msg)
    min_price, max_price = extract_price_range(raw_msg)
    body_metrics = extract_body_metrics(raw_msg, default_gender=preferred_gender)
    has_body_metrics = any(body_metrics[k] is not None for k in ("height_cm", "weight_kg", "foot_cm"))

    return ParsedChatbotEntities(
        norm_msg=norm_msg,
        detected_sport=_match_alias(entity_msg, SPORT_ALIASES),
        detected_product_type=_match_alias(entity_msg, PRODUCT_TYPE_ALIASES),
        specific_kw=_match_alias(entity_msg, SPECIFIC_ITEM_KEYWORDS),
        requested_size=extract_requested_size(raw_msg),
        min_price=min_price,
        max_price=max_price,
        body_metrics=body_metrics,
        has_body_metrics=has_body_metrics,
    )


def calculate_clothing_size(gender: str, height: float, weight: float, lang: str) -> Tuple[str, str]:
    """Tính kích cỡ quần áo thể thao chuẩn phom Châu Á theo giới tính, chiều cao và cân nặng."""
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


def calculate_shoe_size(cm: float) -> Tuple[str, str]:
    """Quy đổi chiều dài bàn chân (cm) sang cỡ giày EU và US."""
    thresholds: Tuple[Tuple[float, str, str], ...] = (
        (23.0, "37", "5.0"),
        (23.5, "38", "5.5"),
        (24.0, "39", "6.5"),
        (24.5, "40", "7.5"),
        (25.0, "40.5", "8.0"),
        (25.5, "41", "8.5"),
        (26.0, "42", "9.0"),
        (26.5, "42.5", "9.5"),
        (27.0, "43", "10.0"),
        (27.5, "44", "10.5"),
    )
    for max_cm, eu, us in thresholds:
        if cm <= max_cm:
            return (eu, us)
    return ("45", "11.5")


def has_size_in_stock(prod: Product, tokens: List[str]) -> bool:
    """Kiểm tra sản phẩm có tồn kho thực tế cho đúng size tư vấn hay không."""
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


def compute_effective_price(prod: Product) -> float:
    """Tính giá bán thực tế sau khi kiểm tra hạn giảm giá."""
    ProductService._enforce_discount(prod)
    disc = int(prod.discount_percent or 0)
    raw = float(prod.price or 0.0)
    return raw * (1.0 - disc / 100.0) if disc > 0 else raw


def to_product_card(p: Product, default_reason: Optional[str] = None) -> ChatbotProductCard:
    """Chuyển đổi Document Product sang schema thẻ sản phẩm ChatbotProductCard."""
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

