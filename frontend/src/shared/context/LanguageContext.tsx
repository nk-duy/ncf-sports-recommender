'use client';

import React, { createContext, useContext, useSyncExternalStore, ReactNode } from 'react';
import {
  translateCategoryDisplay,
  translateColorDisplay,
  translateProductTypeDisplay,
  translateSizeDisplay,
  translateSportDisplay,
} from '@/shared/lib/catalogI18n';
import { policyAndSizeDictionary } from '@/shared/lib/policyAndSizeI18n';
import { productDetailDictionary } from '@/shared/lib/productDetailI18n';
import { orderTrackingDictionary } from '@/shared/lib/orderTrackingI18n';

export type Language = 'vi' | 'en';

export interface Translations {
  [key: string]: {
    vi: string;
    en: string;
  };
}

export const dictionary: Translations = {
  // Navigation
  'nav.home': { vi: 'Trang chủ', en: 'Home' },
  'nav.products': { vi: 'Sản phẩm', en: 'Products' },
  'nav.sale': { vi: 'SALE', en: 'SALE' },
  'nav.track_order': { vi: 'Tra cứu đơn', en: 'Track Order' },
  'nav.about': { vi: 'Giới thiệu', en: 'About Us' },
  'nav.contact': { vi: 'Liên hệ', en: 'Contact' },

  // Header Elements
  'header.search_placeholder': {
    vi: 'Tìm kiếm giày chạy, vợt pickleball, áo thể thao...',
    en: 'Search running shoes, pickleball paddles, apparel...',
  },
  'header.login': { vi: 'Đăng Nhập', en: 'Login' },
  'header.cart': { vi: 'Giỏ hàng', en: 'Cart' },
  'header.admin': { vi: 'Trang quản trị', en: 'Admin Portal' },
  'header.my_account': { vi: 'Tài khoản của tôi', en: 'My Account' },
  'header.logout': { vi: 'Đăng xuất', en: 'Logout' },
  'header.role_customer': { vi: 'Khách hàng', en: 'Customer' },
  'header.role_admin': { vi: 'Quản trị viên', en: 'Admin' },
  'header.tier_label': { vi: 'Hạng', en: 'Tier' },
  'header.profile_overview': { vi: 'Hồ sơ cá nhân & Tổng quan', en: 'Profile & Overview' },
  'header.profile_short': { vi: 'Hồ sơ cá nhân', en: 'Profile' },
  'header.order_history': { vi: 'Lịch sử mua hàng', en: 'Order History' },
  'header.orders_short': { vi: 'Đơn hàng', en: 'Orders' },
  'header.wishlist': { vi: 'Sản phẩm yêu thích', en: 'Wishlist' },
  'header.account_settings': { vi: 'Cài đặt tài khoản', en: 'Account Settings' },
  'header.switch_language': { vi: 'Chuyển đổi ngôn ngữ', en: 'Switch language' },
  'header.language_label': { vi: 'Ngôn ngữ', en: 'Language' },
  'header.user_account_aria': { vi: 'Tài khoản người dùng', en: 'User account' },
  'header.open_menu_aria': { vi: 'Mở danh mục menu', en: 'Open navigation menu' },
  'header.close_menu_aria': { vi: 'Đóng menu', en: 'Close menu' },
  'header.quick_nav': { vi: 'Điều hướng nhanh', en: 'Quick Navigation' },
  'header.sports_catalog_title': { vi: 'Danh mục Thể thao (8 Bộ môn)', en: 'Sports Categories (8 Sports)' },
  'header.sports_count_badge': { vi: '8 Môn', en: '8 Sports' },
  'header.login_register_prompt': { vi: 'Đăng nhập / Đăng ký tài khoản', en: 'Sign in / Create account' },
  'header.go_now': { vi: 'Vào ngay', en: 'Sign in' },
  'header.loading_categories': { vi: 'Đang tải danh mục...', en: 'Loading categories...' },
  'header.featured_rec': { vi: 'Gợi ý nổi bật', en: 'Featured Pick' },
  'header.featured_title': {
    vi: 'Đồ Thể Thao Phù Hợp Nhất Với Bạn',
    en: 'Best Sports Gear For You',
  },
  'header.featured_desc': {
    vi: 'Tuyển chọn trang phục và dụng cụ phù hợp nhất với bộ môn của bạn.',
    en: 'Curated apparel and equipment tailored to your sport.',
  },
  'header.view_for_you': { vi: 'Xem gợi ý dành riêng', en: 'View personalized gear' },
  'header.view_all_products': { vi: 'XEM TẤT CẢ SẢN PHẨM', en: 'VIEW ALL PRODUCTS' },
  'header.authentic_badge': {
    vi: 'Hơn 633+ sản phẩm thể thao chính hãng sẵn sàng giao hỏa tốc',
    en: 'Over 633+ authentic sports products ready for express delivery',
  },
  'header.coupon_note': {
    vi: '🎁 Mã KADY10 giảm 10% đơn đầu',
    en: '🎁 Code KADY10 for 10% off 1st order',
  },

  // Search & Notifications
  'search.clear_title': { vi: 'Xóa toàn bộ nội dung tìm kiếm', en: 'Clear search query' },
  'search.visual_title': { vi: 'Tìm kiếm bằng hình ảnh', en: 'Search by image' },
  'search.submit_title': { vi: 'Tìm kiếm', en: 'Search' },
  'search.suggested_products': { vi: 'Sản phẩm gợi ý', en: 'Suggested Products' },
  'search.searching': { vi: 'Đang tìm...', en: 'Searching...' },
  'search.no_matches': { vi: 'Không tìm thấy sản phẩm nào khớp với', en: 'No products found matching' },
  'search.view_all_results': { vi: 'Xem tất cả kết quả cho', en: 'View all results for' },
  'search.history_title': { vi: 'Lịch sử tìm kiếm', en: 'Search History' },
  'search.clear_all': { vi: 'Xóa tất cả', en: 'Clear all' },
  'search.remove': { vi: 'Xóa', en: 'Remove' },
  'search.no_history': { vi: 'Chưa có lịch sử tìm kiếm gần đây', en: 'No recent search history' },
  'search.popular_title': { vi: 'Tìm kiếm phổ biến', en: 'Popular Searches' },
  'notif.title': { vi: 'Thông báo', en: 'Notifications' },
  'notif.new_suffix': { vi: 'mới', en: 'new' },
  'notif.mark_all_read': { vi: 'Đã đọc tất cả', en: 'Mark all as read' },
  'notif.guest_title': { vi: 'Thông báo của bạn', en: 'Your Notifications' },
  'notif.guest_desc': {
    vi: 'Đăng nhập để theo dõi tiến độ đơn hàng, mã giảm giá và ưu đãi dành riêng cho bạn',
    en: 'Sign in to track order updates, vouchers, and exclusive offers made for you',
  },
  'notif.login_now': { vi: 'Đăng nhập ngay', en: 'Sign in now' },
  'notif.empty_title': { vi: 'Chưa có thông báo nào', en: 'No notifications yet' },
  'notif.empty_desc': {
    vi: 'Các thông báo về đơn hàng & ưu đãi sẽ xuất hiện tại đây',
    en: 'Order updates and special offers will appear here',
  },
  'notif.view_all': { vi: 'Xem tất cả thông báo của tôi', en: 'View all notifications' },

  // AI X-Ray Toggle
  'xray.on': { vi: 'BẬT', en: 'ON' },
  'xray.off': { vi: 'TẮT', en: 'OFF' },
  'xray.turn_on_tooltip': {
    vi: 'Bật chế độ giải thích điểm số gợi ý của mô hình NCF',
    en: 'Turn on NCF recommendation score explanations',
  },
  'xray.turn_off_tooltip': {
    vi: 'Tắt chế độ giải thích điểm số gợi ý của mô hình NCF',
    en: 'Turn off NCF recommendation score explanations',
  },
  'xray.match': { vi: 'Phù hợp', en: 'Match' },
  'xray.cross_sport': { vi: 'Khám phá Liên bộ môn', en: 'Cross-Sport Discovery' },
  'xray.ncf_prob': { vi: 'Xác suất NCF:', en: 'NCF Prob:' },
  'xray.cosine_sim': { vi: 'Tương đồng Cosine:', en: 'Cosine Sim:' },
  'xray.vector_score': { vi: 'Điểm Vector:', en: 'Vector Score:' },
  'xray.visual_512d': { vi: 'Thị giác 512D:', en: '512D Visual:' },
  'xray.sport_context': { vi: 'Ngữ cảnh môn:', en: 'Sport Context:' },
  'xray.rating_score': { vi: 'Điểm đánh giá:', en: 'Rating Score:' },

  // Catalog / Products Page (/san-pham)
  'catalog.home': { vi: 'Trang chủ', en: 'Home' },
  'catalog.shop': { vi: 'Cửa hàng', en: 'Shop' },
  'catalog.all_products': { vi: 'Tất cả sản phẩm', en: 'All Products' },
  'catalog.sports_gear': { vi: 'Đồ Thể Thao', en: 'Sports Gear' },
  'catalog.search_prefix': { vi: 'Tìm kiếm', en: 'Search' },
  'catalog.empty_title': { vi: 'Không tìm thấy sản phẩm nào', en: 'No products found' },
  'catalog.empty_subtitle': {
    vi: 'Hãy thử thay đổi từ khóa hoặc bộ lọc',
    en: 'Try adjusting your search keywords or filters',
  },
  'catalog.default_category': { vi: 'SẢN PHẨM THỂ THAO', en: 'SPORTS GEAR' },
  'catalog.no_reviews': { vi: 'Chưa có đánh giá', en: 'No reviews yet' },
  'catalog.wishlist_added': { vi: 'Đã thêm vào danh sách yêu thích', en: 'Added to wishlist' },
  'catalog.wishlist_removed': { vi: 'Đã xóa khỏi yêu thích', en: 'Removed from wishlist' },
  'catalog.wishlist_add_aria': { vi: 'Thêm vào yêu thích', en: 'Add to wishlist' },
  'catalog.wishlist_remove_aria': { vi: 'Xóa khỏi yêu thích', en: 'Remove from wishlist' },
  'catalog.prev_page': { vi: 'Trang trước', en: 'Previous page' },
  'catalog.next_page': { vi: 'Trang sau', en: 'Next page' },

  // Sidebar Filters
  'filter.title': { vi: 'Bộ Lọc Sản Phẩm', en: 'Product Filters' },
  'filter.clear_all': { vi: 'Xóa tất cả', en: 'Clear all' },
  'filter.clear_short': { vi: 'Xóa lọc', en: 'Clear' },
  'filter.mobile_trigger': { vi: 'Bộ lọc & Sắp xếp', en: 'Filters & Sort' },
  'filter.view_results': { vi: 'Xem kết quả', en: 'View results' },
  'filter.sports': { vi: 'Môn thể thao', en: 'Sports' },
  'filter.product_types': { vi: 'Loại sản phẩm', en: 'Product Types' },
  'filter.brands': { vi: 'Thương hiệu', en: 'Brands' },
  'filter.gender': { vi: 'Giới tính', en: 'Gender' },
  'filter.price_range': { vi: 'Mức giá', en: 'Price Range' },
  'filter.colors': { vi: 'Bảng màu sắc', en: 'Colors' },
  'filter.tab_shoes': { vi: 'Giày', en: 'Shoes' },
  'filter.tab_apparel': { vi: 'Quần áo', en: 'Apparel' },
  'filter.tab_accessories': { vi: 'Phụ kiện', en: 'Gear' },
  'filter.size_shoes_eu': { vi: 'Kích thước Giày (Size EU)', en: 'Shoe Sizes (EU)' },
  'filter.size_shoes': { vi: 'Kích thước Giày dép', en: 'Footwear Sizes' },
  'filter.size_apparel_full': { vi: 'Kích thước Quần áo (Size Á/Âu)', en: 'Apparel Sizes' },
  'filter.size_apparel': { vi: 'Kích thước Quần áo', en: 'Apparel Sizes' },
  'filter.size_equipment': { vi: 'Kích thước Phụ kiện & Thiết bị', en: 'Equipment & Accessory Sizes' },
  'filter.price_all': { vi: 'Tất cả mức giá', en: 'All prices' },
  'filter.price_under_1m': { vi: 'Dưới 1.000.000đ', en: 'Under 1,000,000đ' },
  'filter.price_1m_2_5m': { vi: '1.000.000đ - 2.500.000đ', en: '1,000,000đ - 2,500,000đ' },
  'filter.price_over_2_5m': { vi: 'Trên 2.500.000đ', en: 'Over 2,500,000đ' },

  // Storefront Features Strip
  'features.free_shipping_title': { vi: 'Miễn phí giao hàng', en: 'Free Shipping' },
  'features.free_shipping_desc': { vi: 'Đơn hàng từ 500.000đ', en: 'On orders from 500,000đ' },
  'features.return_title': { vi: 'Đổi trả 30 ngày', en: '30-Day Returns' },
  'features.return_desc': { vi: 'Thủ tục nhanh gọn, tiện lợi', en: 'Fast & hassle-free process' },
  'features.authentic_title': { vi: '100% Chính hãng', en: '100% Authentic' },
  'features.authentic_desc': { vi: 'Cam kết bồi thường 200%', en: '200% authenticity guarantee' },
  'features.hotline_title': { vi: 'Hotline 24/7', en: '24/7 Support' },
  'features.hotline_desc': { vi: 'Tư vấn tận tình 1900 6868', en: 'Dedicated help at 1900 6868' },

  // Sports & Disciplines
  'sport.running': { vi: 'Chạy bộ', en: 'Running' },
  'sport.football': { vi: 'Đá bóng', en: 'Football / Soccer' },
  'sport.badminton': { vi: 'Cầu lông', en: 'Badminton' },
  'sport.pickleball': { vi: 'Pickleball', en: 'Pickleball' },
  'sport.volleyball': { vi: 'Bóng chuyền', en: 'Volleyball' },
  'sport.gym': { vi: 'Gym & Fitness', en: 'Gym & Fitness' },
  'sport.outdoor': { vi: 'Dã ngoại', en: 'Outdoor' },
  'sport.accessories': { vi: 'Phụ kiện', en: 'Accessories' },

  // Announcements
  'announcement.freeship': {
    vi: 'Miễn phí giao hàng cho đơn từ 500.000đ',
    en: 'Free nationwide delivery on orders from 500,000đ',
  },
  'announcement.return': {
    vi: 'Đổi trả miễn phí trong 30 ngày',
    en: 'Free 30-day hassle-free returns',
  },
  'announcement.voucher': {
    vi: 'Nhập KADY10 — Giảm 10% cho đơn hàng đầu tiên',
    en: 'Enter KADY10 — 10% off your first order',
  },
  'announcement.hotline': {
    vi: 'Hotline hỗ trợ 24/7: 1900 6868',
    en: '24/7 Hotline support: 1900 6868',
  },
  'announcement.close_aria': {
    vi: 'Đóng thông báo',
    en: 'Dismiss announcement',
  },
  'announcement.copied_title': {
    vi: 'Đã sao chép mã khuyến mãi',
    en: 'Promo code copied',
  },
  'announcement.copied_desc': {
    vi: 'Đã sao chép mã {code} vào bộ nhớ tạm. Áp dụng ngay khi thanh toán!',
    en: 'Copied {code} to clipboard. Apply it at checkout!',
  },
  'announcement.copied_badge': {
    vi: 'Đã chép!',
    en: 'Copied!',
  },

  // Footer
  'footer.brand_desc': {
    vi: 'Hệ thống phân phối đồ thể thao, giày dép và phụ kiện tập luyện hàng đầu Việt Nam. Cam kết chất lượng chính hãng 100%.',
    en: 'Leading sports gear, footwear, and fitness distributor in Vietnam. 100% authentic quality guaranteed.',
  },
  'footer.policies': { vi: 'Chính Sách', en: 'Policies' },
  'footer.categories': { vi: 'Danh Mục', en: 'Categories' },
  'footer.contact': { vi: 'Liên Hệ', en: 'Contact Us' },
  'footer.shipping_policy': { vi: 'Chính sách giao hàng', en: 'Shipping Policy' },
  'footer.return_policy': { vi: 'Đổi trả trong 30 ngày', en: '30-Day Return Policy' },
  'footer.size_guide': { vi: 'Hướng dẫn chọn size', en: 'Size Guide' },
  'footer.warranty_policy': { vi: 'Chính sách bảo hành', en: 'Warranty Policy' },
  'footer.terms': { vi: 'Điều khoản sử dụng', en: 'Terms of Use' },
  'footer.privacy': { vi: 'Chính sách bảo mật', en: 'Privacy Policy' },
  'footer.special_sale': { vi: 'Sale đặc biệt', en: 'Flash Deals' },
  'footer.address': {
    vi: '123 Đường Thể Thao, Quận 7, TP. Hồ Chí Minh',
    en: '123 Sports Blvd, District 7, Ho Chi Minh City',
  },
  'footer.copyright': {
    vi: '© 2026 KADY Sports Store. Bản quyền thuộc về KADY.',
    en: '© 2026 KADY Sports Store. All rights reserved.',
  },

  // About Us Page (/gioi-thieu)
  'about.hero.badge': {
    vi: 'THƯƠNG HIỆU ĐỒ THỂ THAO KADY SPORTS',
    en: 'KADY SPORTS ATHLETIC BRAND',
  },
  'about.hero.title': {
    vi: 'Đồng hành cùng đam mê thể thao & Trải nghiệm mua sắm chuẩn xác',
    en: 'Fueling Your Sporting Passion with Precision Shopping',
  },
  'about.hero.desc': {
    vi: 'KADY Sports mang đến nguồn trang thiết bị, giày dép và trang phục thể thao chính hãng tuyển chọn, giúp bạn nhanh chóng tìm thấy sản phẩm vừa vặn và tối ưu nhất cho từng buổi tập luyện.',
    en: 'KADY Sports curates authentic athletic gear, footwear, and performance apparel — helping you quickly find the perfect fit and optimal equipment for every training session.',
  },
  'about.hero.cta_products': {
    vi: 'Khám phá 633+ sản phẩm',
    en: 'Explore 633+ Products',
  },
  'about.hero.cta_recs': {
    vi: 'Khám phá gợi ý riêng',
    en: 'Explore Personalized Picks',
  },
  'about.hero.cta_size': {
    vi: 'Tư vấn chọn size',
    en: 'Sizing Consultation',
  },

  // About Us - Metrics
  'about.metrics.products.badge': { vi: 'Kho hàng thật', en: 'Authentic Stock' },
  'about.metrics.products.value': { vi: '633+', en: '633+' },
  'about.metrics.products.label': { vi: 'Sản Phẩm Thể Thao', en: 'Sports Products' },
  'about.metrics.products.sub': {
    vi: 'Đầy đủ size, màu sắc & chứng nhận chính hãng',
    en: 'Full range of sizes, colors & certified authentic gear',
  },
  'about.metrics.sports.badge': { vi: 'Danh mục chuyên sâu', en: 'Specialized Catalog' },
  'about.metrics.sports.value': { vi: '8', en: '8' },
  'about.metrics.sports.label': { vi: 'Bộ Môn Trọng Điểm', en: 'Core Sports' },
  'about.metrics.sports.sub': {
    vi: 'Đá bóng, Cầu lông, Running, Pickleball, Gym...',
    en: 'Football, Badminton, Running, Pickleball, Gym & more',
  },
  'about.metrics.support.badge': { vi: 'Chăm sóc tận tâm', en: 'Dedicated Support' },
  'about.metrics.support.value': { vi: '24/7', en: '24/7' },
  'about.metrics.support.label': { vi: 'Tư Vấn Chọn Size', en: 'Size Guidance' },
  'about.metrics.support.sub': {
    vi: 'Hỗ trợ chọn form dáng chuẩn thể trạng Việt Nam',
    en: 'Expert fit advice tailored for athletic comfort',
  },
  'about.metrics.shipping.badge': { vi: 'Chính sách minh bạch', en: 'Transparent Policy' },
  'about.metrics.shipping.value': { vi: '500.000 ₫', en: '500,000 ₫' },
  'about.metrics.shipping.label': { vi: 'Freeship Toàn Quốc', en: 'Nationwide Free Shipping' },
  'about.metrics.shipping.sub': {
    vi: 'Miễn phí giao hàng & Đồng kiểm khi nhận',
    en: 'Free shipping & inspect-on-delivery service',
  },

  // About Us - Core Values
  'about.values.eyebrow': { vi: 'Vì sao chọn KADY?', en: 'Why Choose KADY?' },
  'about.values.title': {
    vi: 'Trải nghiệm mua sắm an tâm & Chuẩn xác',
    en: 'Confident & Precision Shopping Experience',
  },
  'about.values.desc': {
    vi: 'Không chỉ phân phối trang thiết bị thể thao, chúng tôi tập trung giải quyết triệt để nỗi lo chọn nhầm size, hàng kém chất lượng hay chính sách giao vận thiếu linh hoạt.',
    en: 'Beyond supplying sports equipment, we eliminate the frustration of wrong sizing, counterfeit gear, and rigid delivery policies.',
  },
  'about.values.authentic.title': {
    vi: '100% Chính Hãng & Minh Bạch',
    en: '100% Authentic & Transparent',
  },
  'about.values.authentic.desc': {
    vi: 'Toàn bộ giày, vợt, trang phục và phụ kiện đều có nguồn gốc xuất xứ rõ ràng từ các thương hiệu thể thao hàng đầu. Cam kết hoàn tiền gấp 10 lần nếu phát hiện hàng giả.',
    en: 'Every shoe, racket, apparel item, and accessory is sourced directly from leading sports brands. Guaranteed 10x refund if any counterfeit item is found.',
  },
  'about.values.return.title': {
    vi: 'Đổi Trả Tận Nhà 30 Ngày',
    en: '30-Day Doorstep Exchange',
  },
  'about.values.return.desc': {
    vi: 'Mua đồ thể thao quan trọng nhất là vừa vặn. Khách thử không vừa size, shipper mang size mới tới tận nơi đổi cho bạn, không cần mất công ra bưu cục.',
    en: 'The right fit matters most in sports gear. If your size is not quite right, our courier brings the replacement straight to your door — no post office trips needed.',
  },
  'about.values.inspect.title': {
    vi: 'Đồng Kiểm Khi Nhận Hàng',
    en: 'Inspect Before You Pay',
  },
  'about.values.inspect.desc': {
    vi: 'Bạn luôn được quyền mở hộp kiểm tra đúng mẫu mã, đúng size và kiểm tra độ hoàn thiện chất liệu trước khi thanh toán tiền cho nhân viên giao vận.',
    en: 'You can always unbox and verify the exact model, size, and material craftsmanship before making payment to our delivery partner.',
  },
  'about.values.delivery.title': {
    vi: 'Giao Nhanh 24 - 48H Toàn Quốc',
    en: 'Fast 24–48H Nationwide Delivery',
  },
  'about.values.delivery.desc': {
    vi: 'Đơn hàng được đóng hộp chống sốc 3 lớp cẩn thận. Miễn phí vận chuyển cho mọi đơn hàng từ 500.000đ tới tất cả 63 tỉnh thành trên toàn quốc.',
    en: 'Every order is carefully packed in 3-layer shock-resistant boxes, with free shipping on orders from 500,000đ across all 63 provinces.',
  },

  // About Us - Personalized Experience Showcase
  'about.showcase.badge': {
    vi: 'TRẢI NGHIỆM MUA SẮM CÁ NHÂN HÓA',
    en: 'PERSONALIZED SHOPPING EXPERIENCE',
  },
  'about.showcase.title': {
    vi: 'Chọn đúng trang bị thể thao theo bộ môn của bạn',
    en: 'Find the Right Gear for Your Sport',
  },
  'about.showcase.desc': {
    vi: 'KADY Sports luôn lắng nghe thói quen tập luyện, số đo và phong cách yêu thích để đồng hành cùng bạn từ sân tập tới giải đấu.',
    en: 'KADY Sports understands your training habits, measurements, and style preferences to support you from daily practice to competitive matches.',
  },
  'about.showcase.curation.badge': { vi: '8 Bộ Môn', en: '8 Sports' },
  'about.showcase.curation.title': {
    vi: 'Tuyển Chọn Theo Bộ Môn',
    en: 'Curated by Sport',
  },
  'about.showcase.curation.desc': {
    vi: 'Phân loại rõ ràng trang phục, giày thi đấu và phụ kiện chuyên dụng cho từng bộ môn từ phong trào đến bán chuyên.',
    en: 'Thoughtfully organized apparel, match footwear, and specialized accessories for every sport from casual players to semi-pros.',
  },
  'about.showcase.sizing.badge': { vi: 'Tư Vấn Size', en: 'Fit Guide' },
  'about.showcase.sizing.title': {
    vi: 'Chuẩn Size & Form Dáng',
    en: 'Accurate Sizing & Fit',
  },
  'about.showcase.sizing.desc': {
    vi: 'Bảng quy đổi kích cỡ giày, quần áo và thông số vợt chi tiết giúp bạn tự tin đặt mua trực tuyến không lo chật hay rộng.',
    en: 'Detailed shoe, apparel size conversion charts and racket specs let you shop online with confidence and zero guesswork.',
  },
  'about.showcase.warranty.badge': { vi: 'Cam Kết KADY', en: 'KADY Promise' },
  'about.showcase.warranty.title': {
    vi: 'Bảo Hành & Đổi Trả Linh Hoạt',
    en: 'Flexible Warranty & Returns',
  },
  'about.showcase.warranty.desc': {
    vi: 'Chế độ bảo hành sản phẩm rõ ràng lên đến 12 tháng cùng chính sách đổi size tận nhà miễn phí trong 30 ngày.',
    en: 'Clear product warranty coverage for up to 12 months backed by free doorstep size exchanges within 30 days.',
  },
  'about.showcase.footer_note': {
    vi: 'Đội ngũ tư vấn thể thao chuyên môn hỗ trợ 7 ngày/tuần trên toàn quốc.',
    en: 'Our dedicated sports specialists are available 7 days a week nationwide.',
  },
  'about.showcase.cta': {
    vi: 'Xem sản phẩm gợi ý trên KADY',
    en: 'Explore Personalized Picks on KADY',
  },

  // About Us - Featured Sports & Brand Partners
  'about.sports.eyebrow': { vi: 'Danh mục trọng tâm', en: 'Core Categories' },
  'about.sports.title': {
    vi: 'Trang bị chuyên sâu từng bộ môn',
    en: 'Specialized Gear for Every Sport',
  },
  'about.sports.view_all': {
    vi: 'Xem toàn bộ 633+ sản phẩm',
    en: 'Browse all 633+ products',
  },
  'about.sports.badminton.name': { vi: 'Cầu lông', en: 'Badminton' },
  'about.sports.badminton.desc': {
    vi: 'Vợt cân bằng, giày chống lật cổ chân, cước & túi chuyên dụng',
    en: 'Balanced rackets, ankle-support court shoes, strings & pro bags',
  },
  'about.sports.pickleball.name': { vi: 'Pickleball', en: 'Pickleball' },
  'about.sports.pickleball.desc': {
    vi: 'Vợt carbon T700, bóng USAPA, giày bám sân & balo đựng đồ',
    en: 'T700 carbon paddles, USAPA balls, court-grip shoes & gear backpacks',
  },
  'about.sports.running.name': { vi: 'Chạy bộ (Running)', en: 'Running' },
  'about.sports.running.desc': {
    vi: 'Giày đệm êm chống chấn thương, áo quần thoáng khí, đai chạy & tất nén',
    en: 'Cushioned running shoes, breathable apparel, running belts & compression socks',
  },
  'about.sports.football.name': {
    vi: 'Bóng đá & Thể thao đồng đội',
    en: 'Football & Team Sports',
  },
  'about.sports.football.desc': {
    vi: 'Giày sân cỏ nhân tạo, phụ kiện bảo hộ đầu gối, găng tay & bình nước',
    en: 'Turf football cleats, knee protection gear, goalkeeper gloves & bottles',
  },
  'about.partners.title': {
    vi: 'Sản phẩm chính hãng từ các thương hiệu thể thao hàng đầu thế giới',
    en: 'Authentic gear from the world’s leading athletic brands',
  },

  // About Us - Contact Section
  'about.contact.eyebrow': { vi: 'Thông tin liên hệ', en: 'Contact Information' },
  'about.contact.brand': { vi: 'KADY Sport Việt Nam', en: 'KADY Sports Vietnam' },
  'about.contact.desc': {
    vi: 'Bạn cần hỗ trợ chọn size, tư vấn chọn vợt hoặc cần kiểm tra tình trạng đơn hàng? Đội ngũ CSKH KADY luôn sẵn sàng giải đáp nhanh chóng.',
    en: 'Need sizing advice, racket recommendations, or an order status check? The KADY customer care team is always ready to help.',
  },
  'about.contact.hq_label': { vi: 'Trụ sở chính', en: 'Headquarters' },
  'about.contact.hotline_label': { vi: 'Hotline hỗ trợ', en: 'Support Hotline' },
  'about.contact.hours': {
    vi: 'Hoạt động: Tất cả các ngày trong tuần (kể cả Thứ 7 & CN)',
    en: 'Opening Hours: Open daily (including Saturday & Sunday)',
  },
  'about.contact.online_badge': {
    vi: 'Tư vấn trực tuyến đang hoạt động',
    en: 'Live consultation is online',
  },
  'about.contact.card_title': {
    vi: 'Bạn cần tư vấn chọn đồ vừa vặn?',
    en: 'Need help finding the perfect fit?',
  },
  'about.contact.card_desc': {
    vi: 'Đừng ngần ngại nhắn tin trực tiếp qua Zalo. Chuyên viên sẽ hỗ trợ bạn đối chiếu số đo, form dáng và hướng dẫn đổi size tận nhà nếu không ưng ý.',
    en: 'Message us directly on Zalo. Our specialists will help compare your measurements, recommend the right fit, and guide you through doorstep size exchanges if needed.',
  },
  'about.contact.zalo_cta': { vi: 'Chat Zalo ngay', en: 'Chat on Zalo' },
  'about.contact.call_cta': { vi: 'Gọi 1900 6868', en: 'Call 1900 6868' },

  // Personalized Recommendations Page (/goi-y)
  'rec.breadcrumb': { vi: 'Sản phẩm gợi ý', en: 'Recommended For You' },
  'rec.hero.eyebrow': { vi: 'Tuyển chọn cho bạn', en: 'Curated for you' },
  'rec.hero.items_unit': { vi: 'sản phẩm', en: 'items' },
  'rec.hero.title_for_user': { vi: 'Sản phẩm gợi ý cho bạn:', en: 'Picked for you,' },
  'rec.hero.title_guest': { vi: 'Gợi ý dành cho bạn', en: 'Recommended For You' },
  'rec.hero.desc': {
    vi: 'Các sản phẩm thể thao phù hợp với sở thích và hoạt động mua sắm của bạn.',
    en: 'Performance gear tailored to your sport preferences and shopping activity.',
  },
  'rec.hero.refresh': { vi: 'Đổi danh sách khác', en: 'Refresh Picks' },
  'rec.hero.refreshing': { vi: 'Đang làm mới...', en: 'Refreshing...' },

  // /goi-y Sport Filter Chips & Radar Axis Labels (display-only, backend keys untouched)
  'rec.sport.all': { vi: 'Tất cả', en: 'All Sports' },
  'rec.sport.pickleball': { vi: 'Pickleball', en: 'Pickleball' },
  'rec.sport.badminton': { vi: 'Cầu lông', en: 'Badminton' },
  'rec.sport.running': { vi: 'Chạy bộ', en: 'Running' },
  'rec.sport.football': { vi: 'Đá bóng', en: 'Football' },
  'rec.sport.volleyball': { vi: 'Bóng chuyền', en: 'Volleyball' },
  'rec.sport.gym': { vi: 'Gym & Fitness', en: 'Gym & Fitness' },
  'rec.sport.outdoor': { vi: 'Dã ngoại', en: 'Outdoor' },
  'rec.sport.accessories': { vi: 'Phụ kiện chung', en: 'Accessories' },

  // /goi-y Product Type Tabs
  'rec.type.all': { vi: 'Tất cả loại', en: 'All Types' },
  'rec.type.equipment': { vi: 'Dụng cụ / Thiết bị', en: 'Equipment' },
  'rec.type.shoes': { vi: 'Giày dép', en: 'Footwear' },
  'rec.type.clothes': { vi: 'Quần áo', en: 'Apparel' },
  'rec.type.accessories': { vi: 'Phụ kiện', en: 'Accessories' },

  // /goi-y Sort Options
  'rec.sort.aria': { vi: 'Sắp xếp sản phẩm gợi ý', en: 'Sort recommended products' },
  'rec.sort.default': { vi: 'Phù hợp nhất', en: 'Best Match' },
  'rec.sort.price_asc': { vi: 'Giá tăng dần', en: 'Price: Low to High' },
  'rec.sort.price_desc': { vi: 'Giá giảm dần', en: 'Price: High to Low' },
  'rec.sort.discount': { vi: 'Giảm giá nhiều nhất', en: 'Biggest Savings' },
  'rec.sort.rating': { vi: 'Đánh giá cao nhất', en: 'Top Rated' },

  // /goi-y Priority Tuning Lab & Radar Chart
  'rec.lab.updating': { vi: 'Đang cập nhật...', en: 'Updating...' },
  'rec.lab.discovery_active': { vi: 'Đang mở rộng đa bộ môn', en: 'Cross-sport discovery active' },
  'rec.lab.summary_behavior': { vi: 'Hành vi', en: 'Behavior' },
  'rec.lab.summary_style': { vi: 'Kiểu dáng', en: 'Style' },
  'rec.lab.summary_sport': { vi: 'Bộ môn', en: 'Sport' },
  'rec.lab.toggle_open': {
    vi: 'Tùy chỉnh ưu tiên & Biểu đồ Radar',
    en: 'Tune Priorities & Radar Chart',
  },
  'rec.lab.toggle_close': { vi: 'Thu gọn', en: 'Collapse' },
  'rec.lab.preset_balanced': { vi: 'Cân bằng', en: 'Balanced' },
  'rec.lab.preset_behavior': { vi: 'Ưu tiên hành vi', en: 'Behavior First' },
  'rec.lab.preset_style': { vi: 'Ưu tiên kiểu dáng', en: 'Style First' },
  'rec.lab.title': { vi: 'Tùy chỉnh ưu tiên gợi ý', en: 'Personalize Your Recommendations' },
  'rec.lab.desc': {
    vi: 'Cân chỉnh mức độ ưu tiên theo thói quen mua sắm, kiểu dáng và bộ môn thể thao của bạn.',
    en: 'Fine-tune how we weigh your shopping history, product style, and favorite sports.',
  },
  'rec.lab.reset': { vi: 'Đặt lại mặc định', en: 'Reset Defaults' },
  'rec.lab.slider_ncf': { vi: 'Thói quen & Lịch sử mua sắm', en: 'Shopping Habits & History' },
  'rec.lab.slider_ncf_tech': {
    vi: 'Thói quen & Lịch sử tương tác (NeuMF 32D)',
    en: 'Interaction History (NeuMF 32D)',
  },
  'rec.lab.slider_visual': { vi: 'Kiểu dáng & Màu sắc sản phẩm', en: 'Product Style & Color Match' },
  'rec.lab.slider_visual_tech': {
    vi: 'Kiểu dáng & Màu sắc tương đồng (Thị giác 512D)',
    en: 'Visual Style & Color Match (512D)',
  },
  'rec.lab.slider_context': { vi: 'Ưu tiên cùng bộ môn thể thao', en: 'Prioritize Same Sport' },
  'rec.lab.discovery_title': { vi: 'Mở rộng khám phá bộ môn khác', en: 'Explore Related Sports' },
  'rec.lab.discovery_desc': {
    vi: 'Hiển thị thêm sản phẩm từ các bộ môn thể thao liên quan',
    en: 'Surface relevant gear from other sports beyond your usual picks',
  },
  'rec.lab.formula_label': { vi: 'Công thức xếp hạng:', en: 'Ranking Formula:' },
  'rec.radar.title': { vi: 'Sở thích theo bộ môn', en: 'Sport Affinity Profile' },
  'rec.radar.subtitle': {
    vi: 'Mức độ phù hợp trên 8 bộ môn thể thao',
    en: 'Affinity score across 8 core sports',
  },
  'rec.radar.aria': {
    vi: 'Biểu đồ Radar Tương thích 8 Bộ môn',
    en: '8-Sport Affinity Radar Chart',
  },
  'rec.radar.legend_ncf': { vi: 'Hành vi mua sắm', en: 'Shopping Behavior' },
  'rec.radar.legend_ncf_tech': { vi: 'Hành vi NCF 32D', en: '32D NCF Behavior' },
  'rec.radar.legend_visual': { vi: 'Kiểu dáng sản phẩm', en: 'Product Style' },
  'rec.radar.legend_visual_tech': { vi: 'Thị giác 512D', en: '512D Visual Style' },

  // /goi-y Empty State, Card & Footer CTA
  'rec.empty.title': { vi: 'Không tìm thấy sản phẩm phù hợp', en: 'No matching gear found' },
  'rec.empty.desc': {
    vi: 'Hãy thử chọn lại phân loại hoặc đổi bộ môn khác.',
    en: 'Try selecting another product category or switching to a different sport.',
  },
  'rec.empty.reset_cta': { vi: 'Xem tất cả gợi ý', en: 'View All Recommendations' },
  'rec.footer.view_all': { vi: 'Xem tất cả sản phẩm KADY', en: 'Browse All KADY Products' },
  'rec.card.default_sport': { vi: 'Thể thao', en: 'Sports' },

  // Common UI & Floating KADY AI Chatbot Widget
  'common.back_to_top': { vi: 'Lên đầu trang', en: 'Back to top' },
  'chatbot.launcher_label': { vi: 'Trợ lý KADY Sports', en: 'KADY Sports Advisor' },
  'chatbot.launcher_open_aria': {
    vi: 'Mở Trợ lý Tư vấn KADY Sports',
    en: 'Open KADY Sports Advisor',
  },
  'chatbot.launcher_bubble': {
    vi: 'Cần chọn size hay gợi ý đồ hợp gu?',
    en: 'Need size help or smart picks?',
  },
  'chatbot.launcher_bubble_1': {
    vi: 'Cần chọn size hay gợi ý đồ hợp gu?',
    en: 'Need size help or smart picks?',
  },
  'chatbot.launcher_bubble_2': {
    vi: 'Nhập chiều cao, cân nặng để đo size chuẩn nhé!',
    en: 'Share your height & weight for a quick size fit!',
  },
  'chatbot.launcher_bubble_3': {
    vi: 'Khám phá đồ thể thao dành riêng cho bạn?',
    en: 'Discover smart picks tailored to your style?',
  },
  'chatbot.launcher_bubble_4': {
    vi: 'Hỏi tôi mã giảm giá hoặc phí ship hôm nay nhé!',
    en: "Ask me for today's promo codes or shipping fees!",
  },
  'chatbot.launcher_bubble_dismiss': {
    vi: 'Ẩn lời chào',
    en: 'Dismiss greeting',
  },
  'chatbot.title': { vi: 'Trợ lý Tư vấn KADY Sports', en: 'KADY Sports Advisor' },
  'chatbot.subtitle': { vi: 'Tra cứu sản phẩm, chọn size & gợi ý thông minh', en: 'Gear lookup, sizing & smart picks' },
  'chatbot.reset_title': { vi: 'Làm mới hội thoại', en: 'Reset conversation' },
  'chatbot.minimize_title': { vi: 'Thu nhỏ', en: 'Minimize' },
  'chatbot.close_title': { vi: 'Đóng', en: 'Close' },
  'chatbot.tab.consult': { vi: 'Hỏi tư vấn', en: 'Advisor' },
  'chatbot.tab.search': { vi: 'Tìm sản phẩm', en: 'Find Gear' },

  // Chatbot Salutation / Profile Card
  'chatbot.profile.title': {
    vi: 'Trợ lý nên gọi bạn thế nào?',
    en: 'How should I address you?',
  },
  'chatbot.profile.name_placeholder': {
    vi: 'Tên gọi, ví dụ: Duy',
    en: 'First name, e.g., Alex',
  },
  'chatbot.profile.mr': { vi: 'Anh', en: 'Mr. (Men)' },
  'chatbot.profile.ms': { vi: 'Chị', en: 'Ms. (Women)' },
  'chatbot.profile.skip': { vi: 'Bỏ qua', en: 'Skip' },
  'chatbot.profile.note': {
    vi: 'Chỉ cần tên gọi, không cần họ. Giúp trợ lý xưng hô đúng, đo size và chọn đồ thể thao phù hợp với bạn.',
    en: 'First name only. Helps personalize greetings, size calculation, and gender-matched gear picks.',
  },
  'chatbot.profile.change': { vi: 'Đổi xưng hô', en: 'Edit name' },
  'chatbot.welcome.default': {
    vi: 'Xin chào! Em là **Trợ lý Tư vấn KADY Sports**. Em có thể giúp bạn tìm sản phẩm, chọn size, tra chính sách hoặc gợi ý dành riêng cho bạn ạ!',
    en: 'Hello! I am the **KADY Sports Advisor**. I can help with gear search, sizing, store policies, or personalized picks for you!',
  },
  'chatbot.welcome.anh_named': {
    vi: 'Chào **anh {name}**! Em có thể giúp anh chọn size, tìm đồ thể thao hoặc gợi ý dành riêng cho anh ạ.',
    en: 'Hi **{name}**! I can help you choose the right men\'s size, browse sports gear, or get personalized picks for you.',
  },
  'chatbot.welcome.chi_named': {
    vi: 'Chào **chị {name}**! Em có thể giúp chị chọn size, tìm đồ thể thao hoặc gợi ý dành riêng cho chị ạ.',
    en: 'Hi **{name}**! I can help you choose the right women\'s size, browse sports gear, or get personalized picks for you.',
  },
  'chatbot.welcome.anh_only': {
    vi: 'Chào **anh**! Em có thể giúp anh chọn size, tìm đồ thể thao hoặc gợi ý dành riêng cho anh ạ.',
    en: 'Hello! I can help you choose the right men\'s size, browse sports gear, or get personalized picks for you.',
  },
  'chatbot.welcome.chi_only': {
    vi: 'Chào **chị**! Em có thể giúp chị chọn size, tìm đồ thể thao hoặc gợi ý dành riêng cho chị ạ.',
    en: 'Hello! I can help you choose the right women\'s size, browse sports gear, or get personalized picks for you.',
  },

  // Chatbot Quick Chips, Cards & Input Footer
  'chatbot.chip.vouchers': { vi: 'Mã giảm giá', en: 'Promo codes' },
  'chatbot.chip.ncf': { vi: 'Gợi ý dành cho bạn', en: 'Smart Picks' },
  'chatbot.chip.size': { vi: 'Tư vấn chọn size', en: 'Size advisor' },
  'chatbot.chip.cart': { vi: 'Phụ kiện giỏ hàng', en: 'Cart accessories' },
  'chatbot.input.placeholder': {
    vi: 'Nhập câu hỏi (VD: cao 1m85 nặng 70kg size gì?, vợt pickleball dưới 1tr5)...',
    en: 'Ask anything (e.g., 185cm 70kg size?, pickleball paddle under 1.5M)...',
  },
  'chatbot.input.send': { vi: 'Gửi', en: 'Send' },
  'chatbot.disclaimer': {
    vi: 'Trợ lý tra cứu & gợi ý tự động, hãy kiểm tra kỹ thông tin trước khi đặt.',
    en: 'Automated lookup & recommendation assistant; please verify details before ordering.',
  },
  'chatbot.size.box_title': { vi: 'Kết quả đo Size chuẩn KADY', en: 'Recommended KADY Size' },
  'chatbot.size.apparel': { vi: 'Quần áo:', en: 'Apparel:' },
  'chatbot.size.shoe': { vi: 'Giày:', en: 'Footwear:' },
  'chatbot.voucher.copied_title': { vi: 'Đã sao chép mã ưu đãi', en: 'Promo code copied' },
  'chatbot.voucher.copied_msg': {
    vi: 'Đã lưu mã {code} vào bộ nhớ tạm!',
    en: 'Copied {code} to clipboard!',
  },
  'chatbot.voucher.copy': { vi: 'Sao chép', en: 'Copy' },
  'chatbot.voucher.copied': { vi: 'Đã chép', en: 'Copied' },
  'chatbot.card.match': { vi: 'Phù hợp', en: 'Match' },
  'chatbot.card.add': { vi: 'Thêm', en: 'Add' },
  'chatbot.card.add_title': { vi: 'Thêm nhanh vào giỏ', en: 'Quick add to cart' },
  'chatbot.card.view': { vi: 'Xem', en: 'View' },
  'chatbot.card.view_title': { vi: 'Xem chi tiết sản phẩm', en: 'View product details' },
  'chatbot.error.network': {
    vi: 'Kết nối máy chủ tư vấn tạm gián đoạn. Bạn vui lòng thử lại hoặc gọi Hotline **1900 6868** nhé!',
    en: 'Advisor connection interrupted. Please try again or call our Hotline **1900 6868**!',
  },

  // Chatbot Tab 2: Direct Product Search
  'chatbot.search.placeholder': {
    vi: 'Tìm tên vợt, giày, áo thể thao...',
    en: 'Search rackets, shoes, jerseys...',
  },
  'chatbot.search.button': { vi: 'Tìm', en: 'Search' },
  'chatbot.search.loading': { vi: 'Đang tìm sản phẩm...', en: 'Searching gear...' },
  'chatbot.search.empty_title': {
    vi: 'Không tìm thấy sản phẩm phù hợp',
    en: 'No matching products found',
  },
  'chatbot.search.empty_desc': {
    vi: 'Thử nhập từ khóa khác hoặc chọn môn thể thao phía trên.',
    en: 'Try another keyword or pick a sport above.',
  },
  'chatbot.search.results_count': { vi: 'kết quả', en: 'results' },

  // Homepage (/) - Hero Banner & Quick Actions
  'home.hero.badge_sale': { vi: '⚡ SIÊU SALE BÙNG NỔ', en: '⚡ MEGA FLASH SALE' },
  'home.hero.badge_new': { vi: '⚡ BỘ SƯU TẬP MỚI 2026', en: '⚡ 2026 NEW COLLECTION' },
  'home.hero.default_subtitle': {
    vi: 'Khám phá ngay hàng trăm sản phẩm thể thao chất lượng cao với ưu đãi tốt nhất.',
    en: 'Discover hundreds of authentic athletic gear & apparel with unbeatable deals.',
  },
  'home.hero.cta_explore': { vi: 'Khám Phá Ngay', en: 'Shop Now' },
  'home.hero.cta_voucher': { vi: 'Săn Voucher 500K', en: 'Claim 500K Vouchers' },
  'home.hero.slide1.title': { vi: 'MEGA SPORTS SALE', en: 'MEGA SPORTS SALE' },
  'home.hero.slide1.subtitle': {
    vi: 'Giảm đến 50% trang phục & thiết bị thể thao đỉnh cao',
    en: 'Up to 50% off performance apparel & pro sports equipment',
  },
  'home.hero.slide1.badge': { vi: 'ĐẠI TIỆC MUA SẮM LỚN NHẤT', en: 'BIGGEST SEASONAL SALE' },
  'home.hero.slide2.title': { vi: 'BỘ SƯU TẬP PICKLEBALL 2026', en: 'PICKLEBALL 2026 COLLECTION' },
  'home.hero.slide2.subtitle': {
    vi: 'Vợt carbon T700 siêu nhẹ & bóng đạt chuẩn USAPA',
    en: 'Ultralight T700 carbon paddles & USAPA-approved balls',
  },
  'home.hero.slide2.badge': { vi: 'XU HƯỚNG THỂ THAO MỚI', en: 'TRENDING SPORT' },
  'home.hero.slide3.title': { vi: 'PRO RUNNING SPEED', en: 'PRO RUNNING SPEED' },
  'home.hero.slide3.subtitle': {
    vi: 'Đệm khí đàn hồi cao, bứt phá mọi kỷ lục cá nhân',
    en: 'Responsive carbon cushioning built to beat your personal best',
  },
  'home.hero.slide3.badge': { vi: 'BỘ SƯU TẬP CHẠY BỘ', en: 'RUNNING COLLECTION' },
  'home.quick.sale.title': { vi: 'Siêu Sale 50%', en: 'Flash Sale 50%' },
  'home.quick.sale.sub': { vi: 'Deal chớp nhoáng', en: 'Limited-time deals' },
  'home.quick.voucher.title': { vi: 'Kho Voucher', en: 'Voucher Hub' },
  'home.quick.voucher.sub': { vi: 'Mã giảm đến 150k', en: 'Save up to 150K' },
  'home.quick.freeship.title': { vi: 'Freeship Toàn Quốc', en: 'Free Shipping' },
  'home.quick.freeship.sub': { vi: 'Đơn hàng từ 500K', en: 'Orders from 500K' },
  'home.quick.new.title': { vi: 'Hàng Mới Về', en: 'New Arrivals' },
  'home.quick.new.sub': { vi: 'Bộ sưu tập 2026', en: '2026 Collection' },
  'home.quick.authentic.title': { vi: '100% Chính Hãng', en: '100% Authentic' },
  'home.quick.authentic.sub': { vi: 'Bồi hoàn 200%', en: '200% guarantee' },

  // Homepage - Quick Sports Nav
  'home.sports_nav.title': { vi: 'Chọn Nhanh Theo Môn Thể Thao', en: 'Shop By Sport' },
  'home.sports_nav.subtitle': {
    vi: 'Khám phá trọn bộ dụng cụ và trang phục chuyên nghiệp theo từng bộ môn bạn yêu thích',
    en: 'Explore pro-grade equipment and apparel tailored to your favorite discipline',
  },
  'home.sports_nav.view_all': { vi: 'Tất cả bộ môn', en: 'All Sports' },
  'home.sports_nav.badge_trending': { vi: 'XU HƯỚNG', en: 'TRENDING' },
  'home.sports_nav.pickleball.name': { vi: 'Pickleball', en: 'Pickleball' },
  'home.sports_nav.pickleball.slogan': {
    vi: 'Vợt sợi carbon, bóng thi đấu',
    en: 'Carbon paddles & tournament balls',
  },
  'home.sports_nav.badminton.name': { vi: 'Cầu Lông', en: 'Badminton' },
  'home.sports_nav.badminton.slogan': {
    vi: 'Vợt công thủ, cước trợ lực',
    en: 'Pro rackets & power strings',
  },
  'home.sports_nav.running.name': { vi: 'Chạy Bộ', en: 'Running' },
  'home.sports_nav.running.slogan': {
    vi: 'Giày đĩa đệm carbon, đồ nhẹ',
    en: 'Carbon-plate shoes & light kits',
  },
  'home.sports_nav.football.name': { vi: 'Bóng Đá', en: 'Football' },
  'home.sports_nav.football.slogan': {
    vi: 'Giày đinh FG/TF, bóng tiêu chuẩn',
    en: 'FG/TF boots & match balls',
  },
  'home.sports_nav.volleyball.name': { vi: 'Bóng Chuyền', en: 'Volleyball' },
  'home.sports_nav.volleyball.slogan': {
    vi: 'Giày bọc mắt cá, bóng thi đấu',
    en: 'Court shoes & match volleyballs',
  },
  'home.sports_nav.outdoor.name': { vi: 'Dã Ngoại & Cắm Trại', en: 'Outdoor & Camping' },
  'home.sports_nav.outdoor.slogan': {
    vi: 'Lều trại, phụ kiện sinh tồn',
    en: 'Tents & trail essentials',
  },
  'home.sports_nav.gym.name': { vi: 'Gym & Thể Hình', en: 'Gym & Fitness' },
  'home.sports_nav.gym.slogan': {
    vi: 'Đồ tập co giãn, dây kháng lực',
    en: 'Training kits & resistance bands',
  },
  'home.sports_nav.accessories.name': { vi: 'Phụ Kiện Thể Thao', en: 'Sports Accessories' },
  'home.sports_nav.accessories.slogan': {
    vi: 'Bình nước, tất, túi chuyên dụng',
    en: 'Bottles, socks & gym bags',
  },

  // Homepage - Flash Sale
  'home.flash.title': { vi: 'FLASH SALE CHỚP NHOÁNG', en: 'FLASH SALE DEALS' },
  'home.flash.view_all': { vi: 'Xem tất cả deal', en: 'View All Deals' },
  'home.flash.sold': { vi: 'Đã bán', en: 'Sold' },
  'home.flash.selling_fast': { vi: 'SẮP HẾT', en: 'SELLING FAST' },

  // Homepage - AI Recommended Products
  'home.rec.title_for_user': { vi: 'Gợi ý cho bạn:', en: 'Picked for you,' },
  'home.rec.title_guest': { vi: 'Gợi ý dành cho bạn', en: 'Recommended For You' },
  'home.rec.subtitle': {
    vi: 'Các sản phẩm được chọn lọc phù hợp với sở thích thể thao của bạn.',
    en: 'Curated picks matched to your sporting profile and browsing activity.',
  },
  'home.rec.tab_all': { vi: 'Tất cả', en: 'All' },
  'home.rec.tab_equipment': { vi: 'Dụng cụ', en: 'Equipment' },
  'home.rec.tab_shoes': { vi: 'Giày dép', en: 'Footwear' },
  'home.rec.tab_clothes': { vi: 'Quần áo', en: 'Apparel' },
  'home.rec.refresh': { vi: 'Đổi gợi ý', en: 'Refresh' },
  'home.rec.refreshing': { vi: 'Đang tải...', en: 'Loading...' },
  'home.rec.refresh_title': { vi: 'Đổi danh sách gợi ý khác', en: 'Refresh recommendation list' },
  'home.rec.empty': {
    vi: 'Không có sản phẩm nào trong phân mục này.',
    en: 'No items found in this category.',
  },
  'home.rec.view_all': { vi: 'Xem tất cả sản phẩm gợi ý', en: 'View All Personalized Picks' },

  // Homepage - Shop By Category
  'home.cat.title': { vi: 'Sản phẩm theo môn thể thao', en: 'Shop by Sport' },
  'home.cat.subtitle': {
    vi: 'Chọn môn thể thao bạn quan tâm để xem các trang thiết bị và dụng cụ phù hợp.',
    en: 'Select a sport to explore specialized equipment, footwear, and kits.',
  },
  'home.cat.view_all_prefix': { vi: 'Xem tất cả đồ', en: 'Shop all' },
  'home.cat.view_all_suffix': { vi: '', en: 'gear' },
  'home.cat.explore_prefix': { vi: 'Khám phá bộ sưu tập', en: 'Explore' },
  'home.cat.explore_suffix': { vi: '', en: 'Collection' },
  'home.cat.updating': { vi: 'Đang cập nhật thêm sản phẩm môn', en: 'More gear coming soon for' },
  'home.cat.authentic_fallback': { vi: 'Chính hãng', en: 'Authentic' },
  'home.cat.pickleball.tag': { vi: 'ĐANG THỊNH HÀNH', en: 'TRENDING NOW' },
  'home.cat.pickleball.slogan': {
    vi: 'Tốc Độ & Kiểm Soát Cầu Chuẩn Xác',
    en: 'Speed & Precision Shot Control',
  },
  'home.cat.pickleball.desc': {
    vi: 'Bộ sưu tập vợt sợi carbon T700, bóng thi đấu USAPA và giày bám sân chuyên dụng cho bộ môn hot nhất hiện nay.',
    en: 'T700 carbon fiber paddles, USAPA match balls, and high-grip court shoes built for today’s fastest-growing sport.',
  },
  'home.cat.badminton.tag': { vi: 'SMASH UY LỰC', en: 'POWER SMASH' },
  'home.cat.badminton.slogan': {
    vi: 'Linh Hoạt Trên Từng Bước Di Chuyển',
    en: 'Explosive Agility on Every Rally',
  },
  'home.cat.badminton.desc': {
    vi: 'Khám phá các dòng vợt công thủ toàn diện 3U/4U, cước trợ lực và giày đệm khí giảm chấn thương gối.',
    en: 'Discover balanced 3U/4U rackets, responsive strings, and shock-absorbing court shoes for joint protection.',
  },
  'home.cat.running.tag': { vi: 'BỨT TỐC TỐI ĐA', en: 'MAX SPEED' },
  'home.cat.running.slogan': {
    vi: 'Đệm Êm Vượt Trội, Chinh Phục Mọi Cung Đường',
    en: 'Plush Cushioning to Conquer Every Mile',
  },
  'home.cat.running.desc': {
    vi: 'Giày chạy bộ đệm carbon siêu nhẹ, trang phục Dry-fit thoáng khí và phụ kiện đai chạy bộ điện thoại tiện lợi.',
    en: 'Ultralight carbon-plated running shoes, breathable Dry-fit kits, and ergonomic running belts.',
  },
  'home.cat.football.tag': { vi: 'LÀM CHỦ TRẬN ĐẤU', en: 'OWN THE PITCH' },
  'home.cat.football.slogan': {
    vi: 'Cảm Giác Bóng Chuẩn Xác, Bám Sân Tối Đa',
    en: 'True Ball Feel & Maximum Turf Traction',
  },
  'home.cat.football.desc': {
    vi: 'Giày đinh TF sân cỏ nhân tạo, bóng thi đấu đạt chuẩn FIFA PRO và găng tay thủ môn dính bóng cao cấp.',
    en: 'TF artificial-turf boots, FIFA PRO match balls, and high-grip goalkeeper gloves.',
  },
  'home.cat.outdoor.tag': { vi: 'KHÁM PHÁ THIÊN NHIÊN', en: 'EXPLORE THE WILD' },
  'home.cat.outdoor.slogan': {
    vi: 'Bền Bỉ Trong Mọi Điều Kiện Thời Tiết',
    en: 'Built Tough for Every Trail & Weather',
  },
  'home.cat.outdoor.desc': {
    vi: 'Lều cắm trại chống thấm PU3000, balo leo núi công thái học, đèn pin dã ngoại và gậy trekking siêu bền.',
    en: 'PU3000 waterproof tents, ergonomic trekking packs, camp lanterns, and durable hiking poles.',
  },
  'home.cat.gym.tag': { vi: 'XÂY DỰNG THỂ LỰC', en: 'BUILD STRENGTH' },
  'home.cat.gym.slogan': {
    vi: 'Tối Ưu Form Tập & Thấm Hút Mồ Hôi',
    en: 'Engineered Fit & Sweat-Wicking Comfort',
  },
  'home.cat.gym.desc': {
    vi: 'Bộ quần áo tập gym co giãn 4 chiều, găng tay nâng tạ trợ lực cổ tay và bình lắc thể thao 750ml.',
    en: '4-way stretch training apparel, wrist-support lifting gloves, and 750ml shaker bottles.',
  },

  // Homepage - Trending Products
  'home.trending.title': { vi: 'Sản phẩm bán chạy & Xu hướng', en: 'Best Sellers & Trending' },
  'home.trending.subtitle': {
    vi: 'Những sản phẩm thể thao được mua nhiều nhất tại cửa hàng.',
    en: 'Our most popular performance gear loved by athletes.',
  },
  'home.trending.tab_bestseller': { vi: 'Bán Chạy Nhất', en: 'Best Sellers' },
  'home.trending.tab_newest': { vi: 'Hàng Mới Về', en: 'New Arrivals' },
  'home.trending.tab_toprated': { vi: 'Đánh Giá Cao', en: 'Top Rated' },
  'home.trending.badge_bestseller': { vi: 'BÁN CHẠY', en: 'BEST SELLER' },
  'home.trending.badge_new': { vi: 'MỚI 2026', en: 'NEW 2026' },
  'home.trending.badge_stars': { vi: 'SAO', en: 'STARS' },
  'home.trending.badge_favorite': { vi: 'YÊU THÍCH', en: 'TOP PICK' },
  'home.trending.updating': { vi: 'Đang cập nhật danh mục sản phẩm...', en: 'Updating catalog...' },
  'home.trending.footer_note': {
    vi: 'Cập nhật liên tục theo doanh số và lượt đánh giá từ khách hàng',
    en: 'Continuously updated from verified sales and customer reviews',
  },
  'home.trending.view_all': { vi: 'Xem tất cả sản phẩm thể thao', en: 'Browse All Sports Gear' },

  // Homepage - Brand Logos
  'home.brands.title': { vi: 'Thương Hiệu Thể Thao Hàng Đầu', en: 'Leading Sports Brands' },
  'home.brands.hover_hint': { vi: 'Rê chuột để dừng lại', en: 'Hover to pause' },
  'home.brands.view_all': { vi: 'Xem tất cả ({count} hãng)', en: 'View all ({count} brands)' },

  // Homepage - Testimonials
  'home.reviews.eyebrow': { vi: 'Đánh Giá Trải Nghiệm Khách Hàng', en: 'Verified Customer Reviews' },
  'home.reviews.title': {
    vi: 'Khách Hàng Nói Gì Về KADY SPORT',
    en: 'What Athletes Say About KADY Sports',
  },
  'home.reviews.subtitle': {
    vi: 'Tổng hợp các đánh giá thực tế từ khách hàng đã mua và trải nghiệm sản phẩm',
    en: 'Real feedback from verified buyers across Vietnam',
  },
  'home.reviews.verified_buyer': { vi: 'Đã mua hàng', en: 'Verified Buyer' },
  'home.reviews.verified_customer': { vi: 'Khách hàng xác thực KADY', en: 'Verified KADY Customer' },

  // Homepage - Email Popup
  'home.popup.badge': { vi: 'Ưu đãi đặc biệt', en: 'Special Offer' },
  'home.popup.title': { vi: 'Giảm Ngay 10%', en: 'Get 10% Off' },
  'home.popup.subtitle': { vi: 'Cho đơn hàng đầu tiên của bạn', en: 'On your very first order' },
  'home.popup.desc': {
    vi: 'Đăng ký nhận bản tin để không bỏ lỡ các chương trình khuyến mãi, sản phẩm mới và deal flash sale độc quyền từ KADY.',
    en: 'Subscribe to our newsletter for exclusive promotions, new arrivals, and member-only flash sales from KADY.',
  },
  'home.popup.placeholder': { vi: 'Nhập email của bạn...', en: 'Enter your email address...' },
  'home.popup.submitting': { vi: 'Đang kích hoạt ưu đãi...', en: 'Activating your code...' },
  'home.popup.cta': { vi: 'Nhận Mã Giảm Giá', en: 'Claim Discount Code' },
  'home.popup.dismiss': {
    vi: 'Không, cảm ơn. Tôi muốn trả giá đầy đủ.',
    en: 'No thanks, I prefer paying full price.',
  },
  'home.popup.success_title': { vi: 'Tuyệt vời!', en: 'You’re All Set!' },
  'home.popup.success_desc': {
    vi: 'Mã giảm giá đã được kích hoạt thành công cho tài khoản của bạn.',
    en: 'Your discount code has been unlocked and is ready to use at checkout.',
  },
  'home.popup.code_label': { vi: 'Mã của bạn:', en: 'Your promo code:' },

  // Visual Search Modal (Tìm kiếm sản phẩm bằng hình ảnh)
  'visual_search.title': {
    vi: 'Tìm kiếm sản phẩm bằng hình ảnh',
    en: 'Visual Product Search',
  },
  'visual_search.subtitle': {
    vi: 'Chụp ảnh trực tiếp, dán ảnh hoặc tải tệp để tìm sản phẩm thể thao tương tự',
    en: 'Take a photo, paste an image, or upload a file to find similar sports gear',
  },
  'visual_search.close_dialog': { vi: 'Đóng hộp thoại', en: 'Close dialog' },
  'visual_search.close': { vi: 'Đóng', en: 'Close' },
  'visual_search.capture_now': { vi: 'Chụp ngay', en: 'Capture Now' },
  'visual_search.cancel': { vi: 'Hủy', en: 'Cancel' },
  'visual_search.preview_alt': { vi: 'Ảnh tìm kiếm', en: 'Search query image' },
  'visual_search.click_to_change': { vi: 'Nhấp để đổi ảnh', en: 'Click to change image' },
  'visual_search.drop_prefix': { vi: 'Kéo thả hoặc', en: 'Drag & drop or' },
  'visual_search.drop_choose': { vi: 'chọn ảnh', en: 'browse image' },
  'visual_search.supported_formats': {
    vi: 'Hỗ trợ JPG, PNG, WEBP hoặc Camera',
    en: 'Supports JPG, PNG, WEBP or Camera',
  },
  'visual_search.camera_live_title': {
    vi: 'Đang mở Camera trực tiếp',
    en: 'Live Camera Active',
  },
  'visual_search.camera_live_label': {
    vi: '📷 Đang mở Camera trực tiếp...',
    en: '📷 Live camera active...',
  },
  'visual_search.selected_image_title': { vi: 'Ảnh đã chọn', en: 'Selected image' },
  'visual_search.default_image_label': {
    vi: 'Ảnh tìm kiếm sản phẩm',
    en: 'Product search image',
  },
  'visual_search.btn_upload': { vi: 'Chọn tệp ảnh', en: 'Upload File' },
  'visual_search.btn_upload_title': {
    vi: 'Chọn tệp ảnh từ máy tính',
    en: 'Choose an image file from your device',
  },
  'visual_search.btn_camera_open': { vi: 'Mở Camera', en: 'Camera' },
  'visual_search.btn_camera_close': { vi: 'Tắt Camera', en: 'Stop Camera' },
  'visual_search.btn_camera_open_title': {
    vi: 'Mở Camera để chụp ảnh trực tiếp',
    en: 'Open Camera to capture a live photo',
  },
  'visual_search.btn_camera_close_title': { vi: 'Tắt camera', en: 'Turn off camera' },
  'visual_search.btn_paste': { vi: 'Dán ảnh', en: 'Paste Image' },
  'visual_search.btn_paste_title': {
    vi: 'Dán ảnh từ bộ nhớ tạm',
    en: 'Paste an image from clipboard',
  },
  'visual_search.samples_heading': {
    vi: 'Hoặc chọn nhanh ảnh mẫu',
    en: 'Or try a sample image',
  },
  'visual_search.results_title': { vi: 'Sản phẩm tương tự', en: 'Similar Products' },
  'visual_search.results_count': { vi: 'sản phẩm', en: 'items' },
  'visual_search.retry': { vi: 'Thử lại', en: 'Retry' },
  'visual_search.loading_title': {
    vi: 'Đang tìm kiếm sản phẩm tương tự...',
    en: 'Searching for similar gear...',
  },
  'visual_search.loading_subtitle': {
    vi: 'Vui lòng chờ trong giây lát',
    en: 'Please wait a moment',
  },
  'visual_search.match_label': { vi: 'Tương đồng', en: 'Match' },
  'visual_search.default_sport': { vi: 'Thể thao', en: 'Sports' },
  'visual_search.no_reviews': { vi: 'Chưa có đánh giá', en: 'No reviews yet' },
  'visual_search.view_detail': { vi: 'Xem chi tiết', en: 'View Details' },
  'visual_search.empty_title': {
    vi: 'Không tìm thấy sản phẩm phù hợp với ảnh này.',
    en: 'No matching products found for this image.',
  },
  'visual_search.empty_subtitle': {
    vi: 'Vui lòng thử tải lên hoặc chọn một ảnh mẫu khác.',
    en: 'Please try uploading or choosing another sample image.',
  },
  'visual_search.clipboard_pasted_name': {
    vi: 'Ảnh đã dán từ Clipboard',
    en: 'Image pasted from clipboard',
  },
  'visual_search.clipboard_link_name': {
    vi: 'Ảnh dán từ liên kết',
    en: 'Image pasted from URL',
  },
  'visual_search.notice_pasted_searching': {
    vi: 'Đã nhận diện ảnh dán! Đang tìm sản phẩm...',
    en: 'Image detected! Searching for matching gear...',
  },
  'visual_search.notice_pasted_short': {
    vi: 'Đã nhận diện ảnh dán!',
    en: 'Image detected from clipboard!',
  },
  'visual_search.err_server': {
    vi: 'Không thể kết nối đến hệ thống tìm kiếm ảnh. Vui lòng thử lại sau.',
    en: 'Unable to connect to the visual search service. Please try again later.',
  },
  'visual_search.err_invalid_format': {
    vi: 'Vui lòng chọn hoặc dán tệp định dạng hình ảnh (.jpg, .png, .webp)',
    en: 'Please select or paste a valid image file (.jpg, .png, .webp)',
  },
  'visual_search.err_file_read': {
    vi: 'Lỗi khi đọc file ảnh từ máy tính hoặc clipboard.',
    en: 'Failed to read the image file from your device or clipboard.',
  },
  'visual_search.err_camera_unsupported': {
    vi: 'Trình duyệt của bạn không hỗ trợ tính năng truy cập Camera.',
    en: 'Your browser does not support camera access.',
  },
  'visual_search.err_camera_denied': {
    vi: 'Bạn đã từ chối cấp quyền Camera. Vui lòng cho phép quyền Camera trong cài đặt trình duyệt.',
    en: 'Camera permission was denied. Please enable camera access in your browser settings.',
  },
  'visual_search.err_camera_not_found': {
    vi: 'Không tìm thấy thiết bị Camera trên máy của bạn.',
    en: 'No camera device was found on your system.',
  },
  'visual_search.err_camera_open': {
    vi: 'Không thể mở Camera. Vui lòng kiểm tra lại thiết bị hoặc chọn tệp ảnh.',
    en: 'Unable to open camera. Please check your device or upload an image file.',
  },
  'visual_search.err_camera_starting': {
    vi: 'Camera đang khởi động, vui lòng chờ 1-2 giây rồi bấm "Chụp ngay".',
    en: 'Camera is starting up. Please wait 1–2 seconds and tap "Capture Now".',
  },
  'visual_search.err_canvas_init': {
    vi: 'Không thể khởi tạo bộ xử lý hình ảnh chụp.',
    en: 'Unable to initialize image capture processor.',
  },
  'visual_search.err_camera_save': {
    vi: 'Lỗi khi lưu ảnh từ Camera.',
    en: 'Failed to capture image from camera.',
  },
  ...policyAndSizeDictionary,
  ...productDetailDictionary,
  ...orderTrackingDictionary,
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string, defaultText?: string) => string;
  translateSport: (sport: string) => string;
  translateProductType: (productType: string) => string;
  translateCategory: (category: string) => string;
  translateColor: (color: string) => string;
  translateSize: (size: string) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'vi',
  setLanguage: () => {},
  toggleLanguage: () => {},
  t: (key: string, defaultText?: string) => defaultText || key,
  translateSport: (sport: string) => sport,
  translateProductType: (productType: string) => productType,
  translateCategory: (category: string) => category,
  translateColor: (color: string) => color,
  translateSize: (size: string) => size,
});

const langListeners = new Set<() => void>();
let memoryLang: Language = 'vi';

function subscribeLanguage(callback: () => void) {
  langListeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === 'kady_lang') callback();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    langListeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

function getClientLanguageSnapshot(): Language {
  if (typeof window === 'undefined') return 'vi';
  try {
    const savedLang = localStorage.getItem('kady_lang');
    if (savedLang === 'vi' || savedLang === 'en') {
      memoryLang = savedLang;
      return savedLang;
    }
  } catch {
    // fallback to memoryLang when storage is inaccessible
  }
  return memoryLang;
}

function getServerLanguageSnapshot(): Language {
  return 'vi';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(
    subscribeLanguage,
    getClientLanguageSnapshot,
    getServerLanguageSnapshot
  );

  const setLanguage = (lang: Language) => {
    memoryLang = lang;
    try {
      localStorage.setItem('kady_lang', lang);
    } catch {
      // ignore storage errors
    }
    langListeners.forEach((listener) => listener());
  };

  const toggleLanguage = () => {
    const nextLang = language === 'vi' ? 'en' : 'vi';
    setLanguage(nextLang);
  };

  const t = (key: string, defaultText?: string): string => {
    const entry = dictionary[key];
    if (entry && entry[language]) {
      return entry[language];
    }
    return defaultText !== undefined ? defaultText : key;
  };

  const translateSport = (sport: string): string => translateSportDisplay(sport, language);

  const translateProductType = (productType: string): string =>
    translateProductTypeDisplay(productType, language);

  const translateCategory = (category: string): string =>
    translateCategoryDisplay(category, language);

  const translateColor = (color: string): string =>
    translateColorDisplay(color, language);

  const translateSize = (size: string): string =>
    translateSizeDisplay(size, language);

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        t,
        translateSport,
        translateProductType,
        translateCategory,
        translateColor,
        translateSize,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
