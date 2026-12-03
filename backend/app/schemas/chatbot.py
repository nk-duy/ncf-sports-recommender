from pydantic import BaseModel, Field
from typing import List, Optional, Literal


class ChatbotMessageRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=500, description="Nội dung câu hỏi của khách hàng")
    cart_item_ids: List[str] = Field(default_factory=list, description="Danh sách product_id đang có trong giỏ hàng")
    current_product_id: Optional[str] = Field(default=None, description="Mã sản phẩm khách đang xem trên trang chi tiết")
    language: Literal["vi", "en"] = Field(default="vi", description="Ngôn ngữ phản hồi ('vi' hoặc 'en')")
    preferred_gender: Optional[Literal["nam", "nu"]] = Field(
        default=None,
        description="Giới tính ưu tiên từ xưng hô Anh (nam) / Chị (nu) của khách hàng",
    )


class ChatbotProductCard(BaseModel):
    product_id: str
    name: str
    price: float
    discount_percent: int = 0
    final_price: float
    image_url: str
    sport_type: Optional[str] = None
    product_type: Optional[str] = None
    rating: float = 4.5
    stock: int = 0
    sizes: List[str] = Field(default_factory=list)
    colors: List[str] = Field(default_factory=list)
    match_percent: int = 92
    ai_reason: Optional[str] = None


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
    suggested_replies: List[str] = Field(default_factory=list)
    latency_ms: float = 0.0

