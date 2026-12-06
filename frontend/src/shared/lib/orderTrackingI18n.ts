export const orderTrackingDictionary = {
  // Track Order Page (/tra-cuu-don-hang)
  'track.breadcrumb_home': { vi: 'Trang chủ', en: 'Home' },
  'track.breadcrumb_current': { vi: 'Tra cứu đơn hàng', en: 'Track Order' },
  'track.title': { vi: 'Kiểm tra trạng thái đơn hàng', en: 'Track Your Order Status' },
  'track.subtitle_prefix': {
    vi: 'Nhập mã đơn hàng của bạn vào bên dưới (ví dụ:',
    en: 'Enter your order ID below (e.g.,',
  },
  'track.subtitle_suffix': {
    vi: ') để theo dõi tiến trình giao hàng theo thời gian thực.',
    en: ') to track your delivery progress in real time.',
  },
  'track.input_placeholder': {
    vi: 'Nhập mã đơn: #ORD-18C309 hoặc ID...',
    en: 'Enter order code: #ORD-18C309 or ID...',
  },
  'track.btn_searching': { vi: 'Đang tra cứu...', en: 'Searching...' },
  'track.btn_search': { vi: 'Tra cứu', en: 'Track' },
  'track.recent_title': { vi: 'Đơn hàng gần đây của bạn:', en: 'Your Recent Orders:' },
  'track.recent_click_title': {
    vi: 'Bấm để tra cứu đơn #{code}',
    en: 'Click to track order #{code}',
  },
  'track.not_found_title': {
    vi: 'Không tìm thấy thông tin đơn hàng',
    en: 'Order Information Not Found',
  },
  'track.not_found_prefix': {
    vi: 'Hệ thống không tìm thấy đơn hàng nào khớp với mã',
    en: 'We could not find any order matching code',
  },
  'track.not_found_suffix': {
    vi: 'Vui lòng kiểm tra lại mã trên email xác nhận hoặc hóa đơn thanh toán của bạn.',
    en: 'Please double-check the order ID on your confirmation email or payment receipt.',
  },
  'track.not_found_hint_prefix': {
    vi: 'Gợi ý: Mã đơn hàng chuẩn có định dạng',
    en: 'Tip: Standard order codes use the format',
  },
  'track.not_found_hint_suffix': {
    vi: '(6 ký tự cuối) hoặc mã ID 24 ký tự',
    en: '(last 6 characters) or the 24-character order ID',
  },
  'track.server_err_title': { vi: 'Lỗi kết nối đến máy chủ.', en: 'Server Connection Error.' },
  'track.server_err_desc': {
    vi: 'Vui lòng kiểm tra kết nối mạng và thử lại sau giây lát.',
    en: 'Please check your internet connection and try again in a moment.',
  },
  'track.guest_note': {
    vi: 'Chưa có tài khoản hoặc chưa đăng nhập? Bạn vẫn có thể tra cứu nhanh bất kỳ lúc nào bằng mã đơn được gửi vào email sau khi thanh toán.',
    en: 'Shopping as a guest or signed out? You can still track your order anytime using the order code sent to your email after checkout.',
  },

  // Order Status Badges
  'track.status.shipping': { vi: 'Đang giao', en: 'Shipping' },
  'track.status.shipping_long': { vi: 'Đang vận chuyển', en: 'In Transit' },
  'track.status.confirmed': { vi: 'Đã duyệt', en: 'Confirmed' },
  'track.status.confirmed_long': { vi: 'Đã xác nhận', en: 'Confirmed' },
  'track.status.delivered': { vi: 'Thành công', en: 'Delivered' },
  'track.status.delivered_long': { vi: 'Giao thành công', en: 'Delivered' },
  'track.status.cancelled': { vi: 'Đã hủy', en: 'Cancelled' },
  'track.status.cancelled_long': { vi: 'Đã hủy đơn', en: 'Cancelled' },
  'track.status.pending': { vi: 'Chờ duyệt', en: 'Pending' },
  'track.status.pending_long': { vi: 'Chờ xác nhận', en: 'Pending' },

  // Order Details Header
  'track.details.order_code': { vi: 'Mã đơn hàng:', en: 'Order Code:' },
  'track.details.placed_at': { vi: 'Ngày đặt:', en: 'Placed on:' },
  'track.details.just_now': { vi: 'Vừa xong', en: 'Just now' },

  // Timeline Stepper
  'track.timeline.heading': {
    vi: 'Tiến Trình Xử Lý Đơn Hàng',
    en: 'Order Processing Timeline',
  },
  'track.timeline.express': { vi: 'Hỏa Tốc 24H', en: '24H Express' },
  'track.timeline.standard': { vi: 'Giao Hàng Tiêu Chuẩn', en: 'Standard Shipping' },
  'track.timeline.cancelled_title': {
    vi: 'Đơn hàng này đã bị hủy hoặc từ chối xử lý',
    en: 'This order has been cancelled or declined',
  },
  'track.timeline.reason_label': { vi: 'Lý do:', en: 'Reason:' },
  'track.timeline.step1_title': { vi: '1. Đã đặt đơn', en: '1. Order Placed' },
  'track.timeline.step1_sub': { vi: 'Hoàn tất', en: 'Completed' },
  'track.timeline.step2_title': { vi: '2. Tiếp nhận & Kiểm kho', en: '2. Confirmed & Packed' },
  'track.timeline.step2_done': { vi: 'Đã sẵn sàng', en: 'Ready to ship' },
  'track.timeline.step2_wait': { vi: 'Đang kiểm kho', en: 'Inspecting stock' },
  'track.timeline.step3_title': { vi: '3. Bàn giao vận chuyển', en: '3. Shipped' },
  'track.timeline.step3_shipping': { vi: 'Đang giao hàng', en: 'Out for delivery' },
  'track.timeline.step3_wait': { vi: 'Chờ bưu cục', en: 'Awaiting carrier' },
  'track.timeline.step4_title': { vi: '4. Giao tận tay bạn', en: '4. Delivered' },
  'track.timeline.step4_done': { vi: 'Đã giao thành công', en: 'Delivered successfully' },
  'track.timeline.step4_eta': { vi: 'Dự kiến 2-3 ngày', en: 'Est. 2–3 days' },
  'track.timeline.carrier_label': { vi: 'Đối tác vận chuyển:', en: 'Carrier:' },
  'track.timeline.tracking_code': { vi: 'Mã vận đơn:', en: 'Tracking No.:' },

  // Recipient & Payment Grid
  'track.recipient.heading': {
    vi: 'Thông Tin Người Nhận & Giao Vận',
    en: 'Recipient & Delivery Details',
  },
  'track.recipient.name': { vi: 'Họ và tên', en: 'Full Name' },
  'track.recipient.name_fallback': { vi: 'Khách hàng', en: 'Customer' },
  'track.recipient.phone': { vi: 'Số điện thoại', en: 'Phone Number' },
  'track.recipient.address': { vi: 'Địa chỉ nhận hàng', en: 'Shipping Address' },
  'track.recipient.not_updated': { vi: 'Chưa cập nhật', en: 'Not provided' },
  'track.recipient.payment_method': { vi: 'Hình thức thanh toán', en: 'Payment Method' },
  'track.recipient.payment_cod': {
    vi: 'Thanh toán khi nhận hàng (COD)',
    en: 'Cash on Delivery (COD)',
  },
  'track.recipient.payment_status': { vi: 'Trạng thái thanh toán', en: 'Payment Status' },
  'track.recipient.paid': { vi: 'Đã thanh toán', en: 'Paid' },
  'track.recipient.unpaid': { vi: 'Chưa thanh toán', en: 'Unpaid' },

  // Order Items Breakdown
  'track.items.heading': { vi: 'Chi Tiết Sản Phẩm', en: 'Order Items' },
  'track.items.fallback_name': { vi: 'Sản phẩm', en: 'Product' },
  'track.items.qty': { vi: 'Số lượng:', en: 'Qty:' },
  'track.items.unit_price': { vi: 'Đơn giá:', en: 'Unit price:' },
  'track.items.subtotal': { vi: 'Tạm tính hàng hóa:', en: 'Items Subtotal:' },
  'track.items.shipping_fee': { vi: 'Phí vận chuyển:', en: 'Shipping Fee:' },
  'track.items.freeship': { vi: 'Miễn phí (Freeship)', en: 'Free Shipping' },
  'track.items.discount': { vi: 'Giảm giá', en: 'Discount' },
  'track.items.voucher_fallback': { vi: 'Voucher', en: 'Promo' },
  'track.items.total': { vi: 'Tổng thanh toán:', en: 'Total Paid:' },
  'track.items.continue_shopping': { vi: 'Tiếp tục mua sắm', en: 'Continue Shopping' },
  'track.items.need_support': {
    vi: 'Cần hỗ trợ đơn hàng này?',
    en: 'Need help with this order?',
  },
} as const;
