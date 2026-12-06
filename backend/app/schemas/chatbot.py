from pydantic import BaseModel, Field
from typing import List, Optional, Literal

from app.models.product import ProductVariant


class ChatbotSearchContext(BaseModel):
    sport_type: str | None = Field(default=None, max_length=40)
    product_type: str | None = Field(default=None, max_length=40)
    keyword: str | None = Field(default=None, max_length=60)
    size: str | None = Field(default=None, max_length=16)
    color: str | None = Field(default=None, max_length=32)
    gender: Literal["nam", "nu"] | None = None
    min_price: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    max_price: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    promo_only: bool = False


class ChatbotSizeContext(BaseModel):
    height_cm: float | None = Field(default=None, ge=100, le=209)
    weight_kg: float | None = Field(default=None, ge=30, le=129)
    gender: Literal["nam", "nu"] | None = None
    sport_type: str | None = Field(default=None, max_length=40)


class ChatbotMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=500, description="Nội dung câu hỏi của khách hàng")
    cart_item_ids: List[str] = Field(default_factory=list, description="Danh sách product_id đang có trong giỏ hàng")
    current_product_id: Optional[str] = Field(default=None, description="Mã sản phẩm khách đang xem trên trang chi tiết")
    search_context: ChatbotSearchContext | None = None
    size_context: ChatbotSizeContext | None = None
    language: Literal["vi", "en"] = Field(default="vi", description="Ngôn ngữ phản hồi ('vi' hoặc 'en')")
    preferred_gender: Optional[Literal["nam", "nu"]] = Field(
        default=None,
        description="Giới tính ưu tiên từ xưng hô Anh (nam) / Chị (nu) của khách hàng",
    )


class ChatbotProductCard(BaseModel):
    product_id: str
    name: str
    price: float
    catalog_price: float
    discount_percent: int = 0
    final_price: float
    image_url: str
    sport_type: Optional[str] = None
    product_type: Optional[str] = None
    rating: float | None = None
    stock: int = 0
    sizes: List[str] = Field(default_factory=list)
    colors: List[str] = Field(default_factory=list)
    variants: List[ProductVariant] = Field(default_factory=list)
    preferred_size: str | None = None
    preferred_color: str | None = None


class ChatbotVoucherCard(BaseModel):
    code: str
    discount_type: str
    discount_value: float
    min_order_value: float = 0.0
    max_discount: Optional[float] = None
    description: str


class ChatbotSizeAdvice(BaseModel):
    gender_label: Optional[str] = None
    clothing_size: Optional[str] = None
    shoe_eu: Optional[str] = None
    shoe_us: Optional[str] = None
    note: str


class ChatbotResponse(BaseModel):
    intent: str
    reply: str
    products: List[ChatbotProductCard] = Field(default_factory=list)
    vouchers: List[ChatbotVoucherCard] = Field(default_factory=list)
    size_advice: Optional[ChatbotSizeAdvice] = None
    search_context: ChatbotSearchContext | None = None
    size_context: ChatbotSizeContext | None = None
    suggested_replies: List[str] = Field(default_factory=list)
    latency_ms: float = 0.0

