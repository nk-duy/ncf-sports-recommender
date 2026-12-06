from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple

from app.core.commerce import active_discount_percent, discounted_vnd, round_vnd
from app.models.product import Product, ProductVariant
from app.schemas.chatbot import ChatbotProductCard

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
    requested_color: Optional[str]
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


MONEY_NUMBER = r"(?:\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)"
MONEY_UNIT = r"(?:trieu|tr|nghin|ngan|ng|vnd|dong|cu|k|d|m)"
COMPACT_MONEY = r"\d+\s*(?:trieu|tr|m)\s*\d{1,2}"
MONEY_TOKEN = rf"(?:{COMPACT_MONEY}|{MONEY_NUMBER}(?:\s*{MONEY_UNIT})?)(?![a-z0-9])"
PRICE_MODIFIERS = (
    ("upper", r"duoi|nho hon|thap hon|toi da|khong qua|under|below|max|<=?"),
    ("lower", r"tren|lon hon|cao hon|it nhat|over|above|tu|>=?"),
    ("around", r"tam|khoang|gia|gan|around|about|budget"),
)


def _parse_money_token(token: str, implied_unit: str = "") -> tuple[float, str]:
    compact = re.fullmatch(r"(\d+)\s*(?:trieu|tr|m)\s*(\d{1,2})", token.strip())
    if compact:
        return float(f"{compact[1]}.{compact[2]}") * 1_000_000, "tr"
    parsed = re.fullmatch(rf"({MONEY_NUMBER})\s*({MONEY_UNIT})?", token.strip())
    number, own_unit = parsed[1], parsed[2]
    grouped = re.fullmatch(r"\d{1,3}(?:[.,]\d{3})+", number)
    val = float(re.sub(r"[.,]", "", number) if grouped else number.replace(",", "."))
    unit = own_unit or (implied_unit if not grouped and val < 1_000 else "")
    if unit in ("tr", "trieu", "cu", "m"):
        return val * 1_000_000, unit
    if unit in ("k", "nghin", "ngan", "ng"):
        return val * 1_000, unit
    if unit or grouped:
        return val, unit or "vnd"
    if val < 100:
        return val * 1_000_000, ""
    if val < 1_000:
        return val * 1_000, ""
    return val, ""


def _extract_price_details(
    text: str,
) -> tuple[Optional[float], Optional[float], Optional[tuple[int, int]]]:
    range_match = re.search(
        rf"(?<![a-z0-9])(?:(tu|from)\s+)?({MONEY_TOKEN})\s*(?:den|toi|-|~|to)\s*({MONEY_TOKEN})",
        text,
    )
    if range_match:
        prefix, first, second = range_match.groups()
        left, left_unit = _parse_money_token(first)
        right, right_unit = _parse_money_token(second)
        # Kích cỡ như 42-43 không phải là khoảng giá.
        if prefix or (left_unit or right_unit) or all(len(s.strip()) >= 4 for s in (first, second)):
            if not left_unit and right_unit:
                left, _ = _parse_money_token(first, right_unit)
            if not right_unit and left_unit:
                right, _ = _parse_money_token(second, left_unit)
            return min(left, right), max(left, right), range_match.span()

    for mode, aliases in PRICE_MODIFIERS:
        match = re.search(rf"(?<![a-z0-9])(?:{aliases})\s*({MONEY_TOKEN})", text)
        if not match:
            continue
        amount, _ = _parse_money_token(match[1])
        if mode == "upper":
            return None, amount, match.span()
        if mode == "lower":
            return amount, None, match.span()
        return round(amount * 0.7), round(amount * 1.35), match.span()

    currency = r"(?:trieu|tr|nghin|ngan|ng|vnd|dong|cu|k|d)"
    standalone = re.search(
        rf"(?<![a-z0-9])(\d+\s*(?:trieu|tr)\s*\d{{1,2}}|{MONEY_NUMBER}\s*{currency})(?![a-z0-9])",
        text,
    )
    if standalone:
        amount, _ = _parse_money_token(standalone[1])
        return None, amount, standalone.span()
    return None, None, None


def extract_price_range(raw_text: str) -> Tuple[Optional[float], Optional[float]]:
    """Trích xuất ngân sách dạng 1tr5, 1m2, 1.200.000đ hoặc 500000."""
    lower, upper, _ = _extract_price_details(strip_accents(raw_text))
    return lower, upper


COLOR_ALIASES = {
    "den": ("den", "black"),
    "trang": ("trang", "white"),
    "xanh navy": ("xanh navy", "xanh dam", "navy blue", "navy"),
    "xanh duong": ("xanh duong", "xanh lam", "blue"),
    "xanh la": ("xanh la", "green"),
    "xanh": ("xanh",),
    "do": ("do", "red"),
    "hong": ("hong", "pink"),
    "vang": ("vang", "yellow"),
    "tim": ("tim", "purple"),
    "cam": ("cam", "orange"),
    "xam": ("xam", "ghi", "gray", "grey"),
    "be": ("be", "kem", "beige", "cream"),
    "nau": ("nau", "brown"),
}
ENGLISH_COLORS = {
    "black", "white", "navy blue", "navy", "blue", "green", "red", "pink",
    "yellow", "purple", "orange", "gray", "grey", "beige", "cream", "brown",
}
COLOR_LABELS_VI = {
    "den": "đen", "trang": "trắng", "xanh duong": "xanh dương", "xanh la": "xanh lá",
    "do": "đỏ", "hong": "hồng", "vang": "vàng", "tim": "tím", "xam": "xám", "nau": "nâu",
}


def color_label(color: str, lang: str) -> str:
    if lang == "vi":
        return COLOR_LABELS_VI.get(color, color)
    return next((alias for alias in COLOR_ALIASES.get(color, ()) if alias in ENGLISH_COLORS), color)


def extract_requested_color(entity_text: str) -> Optional[str]:
    for color, aliases in COLOR_ALIASES.items():
        phrases = tuple(f"mau {alias}" for alias in aliases)
        english = tuple(alias for alias in aliases if alias in ENGLISH_COLORS)
        if has_phrase(entity_text, phrases + english):
            return color
    return None


def extract_requested_size(raw_text: str) -> Optional[str]:
    """Trích xuất kích cỡ sản phẩm có sẵn trong câu tìm kiếm (VD: 'size 42', 'cỡ M', 'size XL')."""
    s = strip_accents(raw_text)
    m = re.search(
        r"\b(?:size|co|eu)\s*(?:eu\s+)?(3[5-9](?:[.,]5)?|4[0-6](?:[.,]5)?|xxs|xs|xxl|2xl|xl|s|m|l)\b",
        s,
    )
    if not m:
        return None
    val = m.group(1).replace(",", ".").upper()
    return "XXL" if val == "2XL" else val


def extract_body_metrics(
    raw_text: str, default_gender: Optional[str] = None, *, without_price: str | None = None
) -> Dict[str, Any]:
    """Trích xuất chiều cao (cm), cân nặng (kg), chiều dài bàn chân (cm) và giới tính an toàn."""
    raw_lower = (raw_text or "").lower()
    s = without_price if without_price is not None else strip_accents(raw_text)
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
    elif has_male_accent or s == "nam" or has_phrase(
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
    normalized = strip_accents(raw_msg)
    norm_msg = f" {normalized} "
    entity_msg = sanitize_for_entity_match(norm_msg)
    min_price, max_price, price_span = _extract_price_details(normalized)
    without_price = normalized
    if price_span is not None:
        start, end = price_span
        without_price = f"{normalized[:start]} {normalized[end:]}"
    body_metrics = extract_body_metrics(raw_msg, default_gender=preferred_gender, without_price=without_price)
    has_body_metrics = any(body_metrics[k] is not None for k in ("height_cm", "weight_kg", "foot_cm"))

    return ParsedChatbotEntities(
        norm_msg=norm_msg,
        detected_sport=_match_alias(entity_msg, SPORT_ALIASES),
        detected_product_type=_match_alias(entity_msg, PRODUCT_TYPE_ALIASES),
        specific_kw=_match_alias(entity_msg, SPECIFIC_ITEM_KEYWORDS),
        requested_size=extract_requested_size(raw_msg),
        requested_color=extract_requested_color(entity_msg),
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


def normalize_size(size: str | None) -> str:
    value = (size or "").strip().upper().replace(",", ".").removeprefix("EU ").strip()
    return "XXL" if value == "2XL" else value


def _matches_color(color: str | None, requested_color: str) -> bool:
    aliases = COLOR_ALIASES.get(requested_color, (requested_color,))
    return has_phrase(strip_accents(color or ""), aliases)


def get_available_variants(
    product: Product, size: str | None = None, color: str | None = None
) -> list[ProductVariant]:
    if (product.stock or 0) <= 0:
        return []
    return [
        variant for variant in product.variants or []
        if variant.stock > 0
        and (not size or normalize_size(variant.size) == normalize_size(size))
        and (not color or _matches_color(variant.color, color))
    ]


def matches_available_options(product: Product, size: str | None, color: str | None) -> bool:
    if (product.stock or 0) <= 0:
        return False
    if product.variants:
        return bool(get_available_variants(product, size, color))
    return (
        (not size or any(normalize_size(item) == normalize_size(size) for item in product.sizes or []))
        and (not color or any(_matches_color(item, color) for item in product.colors or []))
    )


def product_base_price(product: Product, variant: ProductVariant | None = None) -> Decimal:
    return Decimal(str(variant.price if variant and variant.price is not None else product.price))


def compute_effective_price(
    product: Product, variant: ProductVariant | None = None, *, now: datetime | None = None
) -> int:
    """Tính giá bán của phân loại theo cùng quy tắc với checkout."""
    percent = active_discount_percent(product, now or datetime.now(timezone.utc))
    return discounted_vnd(product_base_price(product, variant), percent)


def to_product_card(
    product: Product, variant: ProductVariant | None = None, *, now: datetime | None = None
) -> ChatbotProductCard:
    """Chuyển Document thành thẻ sản phẩm kèm các lựa chọn thực tế."""
    now = now or datetime.now(timezone.utc)
    return ChatbotProductCard(
        product_id=product.product_id,
        name=product.name,
        price=round_vnd(product_base_price(product, variant)),
        catalog_price=round_vnd(product_base_price(product)),
        discount_percent=active_discount_percent(product, now),
        final_price=compute_effective_price(product, variant, now=now),
        image_url=product.image_url,
        sport_type=product.sport_type,
        product_type=product.product_type,
        rating=round(product.rating, 1) if product.rating and product.reviews_count else None,
        stock=product.stock or 0,
        sizes=product.sizes or [],
        colors=product.colors or [],
        variants=product.variants or [],
        preferred_size=variant.size if variant else None,
        preferred_color=variant.color if variant else None,
    )
