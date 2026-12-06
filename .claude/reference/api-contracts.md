# RESTful API Contracts Reference

> **Base URL:** `http://localhost:8000/api/v1`  
> **Format:** `application/json` (UTF-8)

---

## 1. Authentication (`/auth`)

| Method | Endpoint | Quyền | Mô tả | Request Body / Params | Response |
|---|---|---|---|---|---|
| `POST` | `/auth/register` | Public | Đăng ký tài khoản khách hàng mới | `{ email, password, full_name, phone? }` | `{ access_token, token_type, user }` |
| `POST` | `/auth/login` | Public | Đăng nhập hệ thống | `OAuth2PasswordRequestForm` (`username`, `password`) | `{ access_token, token_type, user }` |
| `GET` | `/auth/me` | Bearer Token | Lấy thông tin tài khoản hiện tại | Header: `Authorization: Bearer <token>` | `UserResponse` |

---

## 2. Products Catalog (`/products`)

| Method | Endpoint | Quyền | Mô tả | Request Body / Params | Response |
|---|---|---|---|---|---|
| `GET` | `/products/` | Public | Lọc & phân trang sản phẩm | `page, limit, sport_type, product_type, brand, gender, sort_by, min_price, max_price` *(Hỗ trợ chọn nhiều môn qua dấu phẩy: `sport_type=Đá bóng,Cầu lông`)* | `{ items: Product[], total, page, total_pages }` |
| `GET` | `/products/{id}` | Public | Chi tiết sản phẩm theo UUID hoặc ID | URL param: `id` | `ProductDetailResponse` |
| `POST` | `/products/` | Admin | Tạo mới sản phẩm thể thao | `ProductCreateSchema` | `Product` |
| `PUT` | `/products/{id}` | Admin | Cập nhật trường được gửi và lưu lịch sử | URL param `id`, `ProductUpdateSchema`; gửi `expected_inventory_version` khi sửa tồn kho hoặc biến thể | `Product`; trả `409` nếu phiên bản tồn kho đã đổi. |
| `DELETE`| `/products/{id}` | Admin | Xóa mềm hoặc ẩn sản phẩm | URL param `id` | `{ success: true, message }` |

---

## 3. Recommendation System (`/recommendations`)

| Method | Endpoint | Quyền | Mô tả | Request Body / Params | Response |
|---|---|---|---|---|---|
| `GET` | `/recommendations/` | Public / User | Gợi ý sản phẩm cá nhân hóa, dung hợp Thị giác 48D & Khám phá liên bộ môn | `top_k=8/12, current_product_id?, sport_type?, w_ncf=1.0, w_visual=0.35, w_context=1.0, discovery_mode=false`. *(Nếu có Authorization Bearer, dùng NCF user vector & User Visual Profile 48D)* | `Product[]` *(Đã lọc độc bản)* |
| `GET` | `/recommendations/latent-radar` | Public / User | Biểu đồ Radar sở thích tiềm ẩn 8 bộ môn thể thao (NCF 32D & Thị giác 48D) | `user_id?, w_ncf=1.0, w_visual=0.35` | `LatentRadarAxis[]` *(8 bộ môn, thang 0-100)* |
| `POST` | `/recommendations/cross-sell` | Public | Gợi ý bán kèm theo giỏ hàng (Basket Cross-sell) | `top_k=8`, Body: `string[]` (mảng các `product_id` trong giỏ) | `Product[]` *(Phụ kiện liên quan)* |
| `GET` | `/recommendations/model-info`| Admin | Lấy thông tin siêu dữ liệu & metrics mô hình NCF | Không | `{ has_model, num_users, num_items, metrics, last_trained }` |
| `GET` | `/recommendations/training-status` | Admin | Theo dõi tiến độ huấn luyện thời gian thực | Không | `{ is_training, progress, current_epoch, current_loss, message }` |
| `POST` | `/recommendations/retrain` | Admin | Kích hoạt huấn luyện NCF ngầm (Non-blocking) | Không | `{ status: "started", message, training_status }` |
| `POST` | `/recommendations/log-impression` | Public / User | Ghi nhận lượt hiển thị gợi ý (Impression Tracking) | `{ recommended_product_ids, source, user_id? }` | `{ impression_id, status: "success" }` |
| `POST` | `/recommendations/track-click` | Public / User | Ghi nhận lượt nhấp vào gợi ý để đo CTR thực | `{ impression_id, product_id, user_id? }` | `{ status: "success", message }` |
| `GET` | `/recommendations/metrics` | Admin | Thống kê Online CTR & Offline HR@10 / NDCG@10 | Không | `{ total_impressions, total_clicks, ctr, hit_rate_at_10, ndcg_at_10, sources }` |

---

## 4. Orders & Checkout (`/orders`)

| Method | Endpoint | Quyền | Mô tả | Request Body / Params | Response |
|---|---|---|---|---|---|
| `POST` | `/orders/quote` | Public | Tính trước tổng thanh toán từ danh mục hiện tại | `items` (`product_id`, `quantity`, `size?`, `color?`), `shipping_id?`, `voucher_code?` | `item_prices`, `subtotal`, `shipping_fee`, `discount_amount`, `total_amount`, `voucher_code` được áp dụng, `voucher_warning` nếu mã chưa áp dụng được. |
| `POST` | `/orders/` | Public / User | Đặt hàng và giữ kho trong transaction | `customer_name`, `customer_phone`, `customer_address`, `items` (`product_id`, `quantity`, `size?`, `color?`), `shipping_id?`, `payment_method`, `voucher_code?`, `expected_total?`. Header `Idempotency-Key` (UUIDv4) dùng lại cho cùng lần xác nhận. | `order_id`, `total_amount`, `payment_method`, `payment_reference`, `guest_token`. Gửi lại cùng khóa và cùng nội dung trả về đơn đã tạo. Trả `409` nếu giá thay đổi hoặc cùng khóa được dùng với nội dung khác. |
| `GET` | `/orders/{id}` | Chủ đơn / Admin / Khách có mã truy cập | Xem chi tiết và theo dõi đơn | Bearer token hoặc header `X-Order-Token` nhận khi đặt đơn khách | `OrderDetail` |
| `GET` | `/orders/my-orders` | Bearer Token | Lấy danh sách đơn của người dùng | Header: `Authorization: Bearer <token>` | `Order[]` |
| `PUT` | `/orders/{id}/cancel` | Chủ đơn / Admin | Hủy đơn đang chờ duyệt và hoàn kho, voucher | `id` | `order_id`, `new_status`, `rejection_reason` |
| `PUT` | `/orders/{id}/status` | Admin | Cập nhật xử lý đơn | `status`, `rejection_reason?`, `tracking_code?`, `carrier?` | `order_id`, `new_status`, `payment_status`, `paid_at`, thông tin giao vận |
| `PUT` | `/orders/{id}/payment-status` | Admin | Đối soát thanh toán | `payment_status` (`unpaid`, `paid`, `refunded`), `transaction_id?`, `payment_note?` | `order_id`, trạng thái và thông tin thanh toán |

---

## 5. User Interactions (`/interactions`)

| Method | Endpoint | Quyền | Mô tả | Request Body / Params | Response |
|---|---|---|---|---|---|
| `POST` | `/interactions/` | Public / User | Ghi nhận tương tác (click, view, add-to-cart, purchase) để nạp dữ liệu train NCF | `{ user_id, product_id, interaction_type, rating? }` | `{ success: true }` |

---

## 6. Admin Portal Management (`/admin`)

| Method | Endpoint | Quyền | Mô tả | Request Body / Params | Response |
|---|---|---|---|---|---|
| `GET` | `/admin/dashboard-stats` | Admin | Thống kê doanh thu, số đơn hàng, khách hàng mới | `time_range=7d / 30d` | `{ revenue, orders_count, inventory_alerts, top_selling }` |
| `GET` | `/admin/recent-orders` | Admin | Danh sách đơn hàng mới nhất cần xử lý | `limit=10` | `OrderSummary[]` |

---

## 7. Supporting Endpoints

- **Vouchers (`/vouchers`):** Tra cứu voucher khả dụng, kiểm tra tính hợp lệ và chiết khấu. Trả `409` khi xóa voucher còn được đơn hàng tham chiếu, hoặc đổi mã voucher còn được đơn cũ tham chiếu bằng mã.
- **Reviews (`/reviews`):** Đánh giá sản phẩm (rating 1-5 sao, bình luận, avatar khách hàng). Khi gửi `order_id`, đơn phải thuộc khách đang đăng nhập, đã giao và chứa sản phẩm được đánh giá. Chỉ chủ đơn được mở đánh giá theo mã đơn.
- **Uploads (`/uploads`):** Tải ảnh sản phẩm hoặc banner lên server tĩnh `uploads/`.
- **Banners (`/banners`):** Quản lý slider trang chủ và banner khuyến mãi thể thao.
- **Customers (`/customers`):** Quản lý hồ sơ khách hàng, phân hạng thành viên và tổng chi tiêu.
- **Attributes (`/attributes`):** Quản lý danh mục thuộc tính kích cỡ, màu sắc theo môn thể thao.
- **Chatbot (`POST /chatbot/ask`):** Nhận `message`, `language`, `cart_item_ids?`, `current_product_id?` và `preferred_gender?`. Gửi lại `search_context` hoặc `size_context` từ phản hồi trước khi cần giữ bộ lọc hoặc bổ sung số đo. Phản hồi gồm `intent`, `reply`, các sản phẩm, voucher và gợi ý nhắn tiếp. Thẻ sản phẩm có tồn kho từng biến thể và lựa chọn size/màu khớp câu hỏi nếu có.
