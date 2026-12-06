# MongoDB Database Schema Reference

> **Database Engine:** MongoDB 7.0+  
> **Database Name:** `ncf_recommender_db`  
> **ODM Library:** Beanie (Asynchronous Pydantic-based ODM for Motor)

---

## 1. Collection: `products` (`app.models.product.Product`)

Tập hợp chính lưu trữ kho hàng thể thao và metadata danh mục:

```python
class Product(Document):
    product_id: str                     # Mã nghiệp vụ, chỉ mục duy nhất uq_product_id
    name: str                           # Tên sản phẩm thể thao (VD: Giày Cầu Lông Yonex Eclipsion Z3)
    slug: Optional[str] = None          # Đường dẫn thân thiện SEO
    price: float                        # Giá bán thực tế (VND)
    original_price: Optional[float]     # Giá gốc trước khuyến mãi
    discount_percent: Optional[int] = 0 # Tỷ lệ giảm giá (%)
    image_url: str                      # Ảnh đại diện chính (URL hợp lệ đã verify)
    images: List[str] = []              # Danh sách ảnh phụ cho thumbnail & lightbox
    sport_type: str                     # Môn: Đá bóng, Cầu lông, Bóng chuyền, Pickleball, Chạy bộ, Dã ngoại, Đa dụng
    product_type: str                   # Loại: Giày, Trang phục, Dụng cụ, Thiết bị, Phụ kiện
    category: List[str] = []            # Cây danh mục phân cấp
    sub_category: Optional[str] = None  # Danh mục chi tiết (VD: Bọc Ống Đồng & Vớ)
    brand: Optional[str] = "KADY"       # Thương hiệu: Nike, Adidas, Yonex, Mizuno, Decathlon...
    rating: float = 5.0                 # Điểm đánh giá trung bình (1.0 - 5.0)
    reviews_count: int = 0              # Số lượt đánh giá
    sizes: List[str] = []               # Kích cỡ khả dụng: 38, 39, 40, L, XL, Freesize...
    colors: List[str] = []              # Màu sắc: Đen, Trắng, Đỏ, Xanh Navy...
    stock: int = 100                    # Số lượng tồn kho
    inventory_version: int = 0         # Tăng sau thay đổi tồn kho hoặc biến thể
    gender: Optional[str] = "Unisex"    # Nam, Nữ, Unisex, Trẻ em
    description: Optional[str] = ""     # Mô tả chi tiết chất liệu, công nghệ thể thao
    is_hidden: bool = False             # Ẩn khỏi catalog storefront
    is_deleted: bool = False            # Đánh dấu xóa mềm
    created_at: datetime
    updated_at: datetime
```

---

## 2. Collection: `users` (`app.models.user.User`)

Lưu trữ thông tin tài khoản khách hàng và quản trị viên:

```python
class User(Document):
    user_id: str = Field(default_factory=lambda: str(uuid.uuid4()), unique=True)
    email: EmailStr = Field(unique=True)
    hashed_password: str
    full_name: str
    phone: Optional[str] = None
    role: str = "customer"              # "customer" hoặc "admin"
    is_active: bool = True
    avatar_url: Optional[str] = None
    membership_tier: str = "Bronze"     # Bronze, Silver, Gold, Platinum
    total_spent: float = 0.0            # Tổng tiền đã mua sắm thành công
    created_at: datetime
```

---

## 3. Collection: `orders` (`app.models.order.Order`)

Quản lý thông tin đơn hàng và tiến trình giao vận:

```python
class Order(Document):
    # MongoDB sinh _id (ObjectId). API trả giá trị này dưới tên order_id khi tạo đơn.
    tracking_code: str | None = None
    user_id: str | None = None          # Chuỗi của users._id khi khách đăng nhập
    guest_access_hash: str | None = None  # SHA-256 mã truy cập đơn khách
    customer_name: str
    customer_phone: str
    customer_address: str
    items: List[OrderItem]              # Giá và tên tại thời điểm mua, số lượng và biến thể đã giữ kho
    subtotal: float
    shipping_fee: float
    voucher_code: str | None = None
    voucher_id: PydanticObjectId | None = None
    discount_amount: float = 0.0
    total_amount: float
    payment_method: str                 # COD, BANK_TRANSFER, VNPAY, MOMO
    payment_status: str = "unpaid"      # unpaid, paid, refunded
    payment_reference: str | None = None
    paid_at: datetime | None = None
    status: str = "pending"
    created_at: datetime
```

Mỗi dòng đơn mới lưu `inventory_product_id` và `reserved_variant` để thao tác hủy hoàn đúng kho. Tiền của đơn mới được làm tròn theo đồng VND khi tính, các trường `float` vẫn đọc được dữ liệu đã lưu từ trước.

Chỉ mục duy nhất có điều kiện trên `checkout_key` bảo đảm một mã xác nhận chỉ tạo một đơn trong phạm vi khách tương ứng. `orders.is_reviewed` được tính theo cờ đánh giá của từng dòng trong `items`.

---

## 4. Collection: `interactions` (`app.models.interaction.Interaction`)

Thu thập hành vi người dùng làm tập dữ liệu huấn luyện cho mạng NCF:

```python
class Interaction(Document):
    user_id: str                        # Mã khách hàng
    product_id: str                     # Mã sản phẩm tương tác
    interaction_type: str               # "view", "click", "add_to_cart", "wishlist", "purchase", "review", "positive_review"
    rating: Optional[float] = None      # Trọng số phản hồi ngầm định hoặc điểm đánh giá
    order_id: Optional[str] = None      # Chuỗi của orders._id cho sự kiện purchase
    timestamp: datetime = Field(default_factory=datetime.utcnow)
```

---

## 5. Other Collections

- **`vouchers` (`Voucher`):** `code` có chỉ mục duy nhất `uq_voucher_code`, `discount_type` (percent/fixed/freeship), `discount_value`, `min_order_value`, `max_discount`, `usage_limit`, `used_count`, `valid_until`.
- **`reviews` (`Review`):** `product_id`, `user_id`, `user_name`, `rating` (1-5), `comment`, `avatar_url`, `timestamp`, `order_id` và `verified_purchase`. Nhãn mua hàng xác thực cần có mã của đơn đã giao được xác minh khi lưu đánh giá.
- **`banners` (`Banner`):** `title`, `image_url`, `link_url`, `position` ("hero", "promo_split"), `is_active`, `sort_order`.
- **`attributes` (`Attribute`):** Nhóm thuộc tính cấu hình danh mục thể thao (`sport_type`, `sizes`, `colors`, `brands`).
