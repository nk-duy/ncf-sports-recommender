from beanie import Document
from pydantic import BaseModel, Field
from pymongo import ASCENDING, IndexModel
from typing import Optional, List, Dict, Any
from datetime import datetime, timezone, timedelta

VN_TZ = timezone(timedelta(hours=7))


def now_vn() -> datetime:
    """Trả về thời điểm hiện tại theo múi giờ Việt Nam (UTC+7)."""
    return datetime.now(VN_TZ)


class ProductVariant(BaseModel):
    color: Optional[str] = Field(default="", description="Màu sắc")
    size: Optional[str] = Field(default="", description="Kích cỡ")
    stock: int = Field(default=0, ge=0, description="Tồn kho của phân loại")
    sku: Optional[str] = Field(default="", description="Mã phân loại SKU")
    price: Optional[float] = Field(default=None, description="Giá riêng (nếu có)")


class ProductEditLog(BaseModel):
    edited_by: str = Field(..., description="Tên/Email quản trị viên thực hiện chỉnh sửa")
    edited_by_id: Optional[str] = Field(default=None, description="ID quản trị viên")
    edited_by_email: Optional[str] = Field(default=None, description="Email quản trị viên")
    edited_at: datetime = Field(default_factory=now_vn, description="Thời gian chỉnh sửa (ISO 8601 UTC+7)")
    action: str = Field(default="update", description="Loại thao tác: create | update | status_change")
    changes: Dict[str, Dict[str, Any]] = Field(
        default_factory=dict,
        description="Chi tiết các trường đã thay đổi theo dạng {field: {old, new}}"
    )


class Product(Document):
    product_id: str = Field(..., description="Mã sản phẩm (ASIN)")
    name: str = Field(..., description="Tên sản phẩm")
    price: float = Field(0.0, description="Giá sản phẩm")
    import_price: Optional[float] = Field(default=0.0, ge=0, description="Giá nhập sản phẩm (VNĐ)")
    image_url: str = Field(..., description="Đường dẫn ảnh")
    images: Optional[List[str]] = Field(default=[], description="Các ảnh bổ sung")
    product_type: Optional[str] = Field(default=None, description="Loại sản phẩm (Quần áo, Giày dép, Phụ kiện, Thiết bị)")
    sport_type: Optional[str] = Field(default=None, description="Môn thể thao (Bóng chuyền, Cầu lông, Đá bóng, Chạy bộ, Pickleball, Dã ngoại, Gym & Fitness, Phụ kiện chung)")
    category: Optional[List[str]] = Field(default=[], description="Danh mục tổng hợp")
    sub_category: Optional[str] = Field(default=None, description="Danh mục con (sub_category)")
    brand: Optional[str] = Field(default=None, description="Thương hiệu")
    rating: Optional[float] = Field(default=0.0, description="Điểm đánh giá trung bình")
    reviews_count: Optional[int] = Field(default=0, description="Số lượng đánh giá")
    sizes: Optional[List[str]] = Field(default=[], description="Kích thước có sẵn")
    colors: Optional[List[str]] = Field(default=[], description="Màu sắc có sẵn")
    variants: Optional[List[ProductVariant]] = Field(default=[], description="Danh sách phân loại biến thể (Màu, Size, Tồn kho)")
    gender: Optional[str] = Field(default="Unisex", description="Giới tính (Nam, Nữ, Unisex)")
    stock: Optional[int] = Field(default=100, description="Số lượng tồn kho")
    inventory_version: int = 0
    description: Optional[str] = Field(default="", description="Mô tả chi tiết sản phẩm")
    discount_percent: Optional[int] = Field(default=0, description="Phần trăm giảm giá (nếu có)")
    discount_start_date: Optional[datetime] = Field(default=None, description="Thời gian bắt đầu giảm giá")
    discount_end_date: Optional[datetime] = Field(default=None, description="Thời gian kết thúc giảm giá")
    is_active: Optional[bool] = Field(default=True, description="Trạng thái kinh doanh (True: Đang bán, False: Ngừng kinh doanh)")
    is_hidden: Optional[bool] = Field(default=False, description="Trạng thái ẩn sản phẩm")
    is_deleted: Optional[bool] = Field(default=False, description="Đã chuyển vào thùng rác")
    created_at: Optional[datetime] = Field(default_factory=now_vn, description="Thời gian tạo")
    updated_at: Optional[datetime] = Field(default_factory=now_vn, description="Thời gian cập nhật")
    updated_by: Optional[str] = Field(default=None, description="Quản trị viên cập nhật lần cuối")
    edit_history: Optional[List[ProductEditLog]] = Field(default_factory=list, description="Lịch sử chỉnh sửa sản phẩm")
    ai_explanation: Optional[dict] = Field(default=None, description="Thông tin giải thích thuật toán AI (XAI)")

    class Settings:
        name = "products"
        indexes = [
            IndexModel([("product_id", ASCENDING)], name="uq_product_id", unique=True),
            [("sport_type", 1), ("product_type", 1), ("price", 1)],
            [("is_active", 1), ("is_hidden", 1), ("is_deleted", 1)],
            [("is_hidden", 1), ("is_deleted", 1)],
            [("discount_percent", -1), ("price", 1)],
            [("rating", -1), ("reviews_count", -1)],
            [("name", "text"), ("description", "text")]
        ]
