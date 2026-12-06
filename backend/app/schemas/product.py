from pydantic import BaseModel, ConfigDict, Field, field_serializer
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone, timedelta

VN_TZ = timezone(timedelta(hours=7))


def _serialize_vn_datetime(dt: Optional[datetime]) -> Optional[str]:
    """Chuẩn hóa datetime từ MongoDB (naive UTC hoặc aware) về chuỗi ISO 8601 múi giờ Việt Nam (UTC+7)."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(VN_TZ).isoformat()


class ProductVariant(BaseModel):
    color: Optional[str] = ""
    size: Optional[str] = ""
    stock: int = Field(default=0, ge=0)
    sku: Optional[str] = ""
    price: Optional[float] = None


class ProductEditLogSchema(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    edited_by: str
    edited_by_id: Optional[str] = None
    edited_by_email: Optional[str] = None
    edited_at: datetime
    action: str = "update"
    changes: Dict[str, Dict[str, Any]] = Field(default_factory=dict)

    @field_serializer("edited_at")
    def serialize_edited_at(self, value: datetime) -> Optional[str]:
        return _serialize_vn_datetime(value)


class AIExplanation(BaseModel):
    strategy: str = "hybrid_ncf"  # "hybrid_ncf" | "cold_start" | "cosine_cross_sell" | "visual_ncf_fusion"
    ncf_score: Optional[float] = 0.0
    visual_score: Optional[float] = 0.0
    context_boost: Optional[float] = 0.0
    cosine_score: Optional[float] = 0.0
    rating_score: Optional[float] = 0.0
    final_score: float = 0.0
    match_percent: int = 85
    is_cross_sport_discovery: Optional[bool] = False
    reason: str = ""


class ProductBase(BaseModel):
    product_id: Optional[str] = None
    name: str
    price: float
    import_price: Optional[float] = Field(default=0.0, ge=0)
    image_url: str
    images: Optional[List[str]] = []
    product_type: Optional[str] = None
    sport_type: Optional[str] = None
    category: Optional[List[str]] = []
    sub_category: Optional[str] = None
    brand: Optional[str] = None
    rating: Optional[float] = 0.0
    reviews_count: Optional[int] = 0
    sizes: Optional[List[str]] = []
    colors: Optional[List[str]] = []
    variants: Optional[List[ProductVariant]] = []
    gender: Optional[str] = "Unisex"
    stock: Optional[int] = 100
    description: Optional[str] = ""
    discount_percent: Optional[int] = 0
    discount_start_date: Optional[datetime] = None
    discount_end_date: Optional[datetime] = None
    is_active: Optional[bool] = True
    is_hidden: Optional[bool] = False
    is_deleted: Optional[bool] = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None
    edit_history: Optional[List[ProductEditLogSchema]] = []
    ai_explanation: Optional[AIExplanation] = None


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    expected_inventory_version: int | None = Field(default=None, ge=0)
    name: Optional[str] = None
    price: Optional[float] = None
    import_price: Optional[float] = Field(default=None, ge=0)
    image_url: Optional[str] = None
    images: Optional[List[str]] = None
    product_type: Optional[str] = None
    sport_type: Optional[str] = None
    category: Optional[List[str]] = None
    sub_category: Optional[str] = None
    brand: Optional[str] = None
    rating: Optional[float] = None
    reviews_count: Optional[int] = None
    sizes: Optional[List[str]] = None
    colors: Optional[List[str]] = None
    variants: Optional[List[ProductVariant]] = None
    gender: Optional[str] = None
    stock: Optional[int] = None
    description: Optional[str] = None
    discount_percent: Optional[int] = None
    discount_start_date: Optional[datetime] = None
    discount_end_date: Optional[datetime] = None
    is_active: Optional[bool] = None
    is_hidden: Optional[bool] = None
    is_deleted: Optional[bool] = None


class ProductStatusUpdate(BaseModel):
    is_active: bool


class ProductResponse(ProductBase):
    model_config = ConfigDict(from_attributes=True)

    has_orders: Optional[bool] = None
    order_count: Optional[int] = None
    inventory_version: int = 0

    @field_serializer("created_at", "updated_at")
    def serialize_timestamps(self, value: Optional[datetime]) -> Optional[str]:
        return _serialize_vn_datetime(value)


class ProductHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: str
    name: str
    updated_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    edit_history: List[ProductEditLogSchema] = []

    @field_serializer("updated_at")
    def serialize_updated_at(self, value: Optional[datetime]) -> Optional[str]:
        return _serialize_vn_datetime(value)


class VisualSearchRequest(BaseModel):
    image_base64: Optional[str] = None
    reference_product_id: Optional[str] = None
    sport_type: Optional[str] = None
    filename: Optional[str] = None
    top_k: int = 8


class VisualSearchResponse(BaseModel):
    products: List[ProductResponse]
    metadata: Dict[str, Any]


class ProductDependenciesResponse(BaseModel):
    can_delete: bool
    has_orders: bool
    order_count: int
    review_count: int
    interaction_count: int
    ai_warning: Optional[str] = None
    reason: Optional[str] = None


class ProductDeleteResponse(BaseModel):
    status: str
    message: str

