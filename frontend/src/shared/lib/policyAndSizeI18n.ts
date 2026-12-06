export interface BilingualEntry {
  vi: string;
  en: string;
}

export const policyAndSizeDictionary: Record<string, BilingualEntry> = {
  // Policies Page (/chinh-sach)
  'policy.breadcrumb': {
    vi: 'Chính sách & Quy định',
    en: 'Policies & Terms',
  },
  'policy.hero.title': {
    vi: 'Chính Sách & Quy Định Mua Hàng',
    en: 'Shopping Policies & Terms',
  },
  'policy.hero.desc': {
    vi: 'Thông tin chi tiết về dịch vụ giao vận, bảo hành, đổi size và cam kết bảo mật quyền lợi dành cho khách hàng tại KADY.',
    en: 'Detailed information on shipping, warranty, size exchanges, and our customer privacy commitments at KADY.',
  },
  'policy.sidebar.heading': {
    vi: 'Danh mục chính sách',
    en: 'Policy Categories',
  },
  'policy.tab.giao_hang': {
    vi: 'Chính sách giao hàng',
    en: 'Shipping Policy',
  },
  'policy.tab.doi_tra': {
    vi: 'Đổi trả trong 30 ngày',
    en: '30-Day Return Policy',
  },
  'policy.tab.bao_hanh': {
    vi: 'Chính sách bảo hành',
    en: 'Warranty Policy',
  },
  'policy.tab.dieu_khoan': {
    vi: 'Điều khoản sử dụng',
    en: 'Terms of Use',
  },
  'policy.tab.bao_mat': {
    vi: 'Chính sách bảo mật',
    en: 'Privacy Policy',
  },
  'policy.support.title': {
    vi: 'Cần hỗ trợ trực tiếp?',
    en: 'Need Direct Support?',
  },
  'policy.support.desc': {
    vi: 'Nếu bạn có câu hỏi về đơn hàng, đổi size hoặc bảo hành, đội ngũ CSKH luôn sẵn sàng hỗ trợ từ 08:00 – 21:30 hàng ngày.',
    en: 'If you have questions about an order, size exchange, or warranty, our customer care team is ready to help daily from 08:00 – 21:30.',
  },
  'policy.support.hotline': {
    vi: 'Hotline: 1900 6868',
    en: 'Hotline: 1900 6868',
  },
  'policy.support.zalo': {
    vi: 'Nhắn tin qua Zalo',
    en: 'Message on Zalo',
  },

  // Tab: Shipping Policy
  'policy.shipping.title': {
    vi: 'Chính Sách Giao Hàng & Đồng Kiểm',
    en: 'Shipping & Open-Box Inspection Policy',
  },
  'policy.shipping.subtitle': {
    vi: 'Áp dụng cho toàn bộ đơn hàng đặt qua website',
    en: 'Applies to all orders placed via the website',
  },
  'policy.shipping.promo_label': {
    vi: 'Ưu đãi vận chuyển:',
    en: 'Shipping Offer:',
  },
  'policy.shipping.promo_before': {
    vi: 'Miễn phí giao hàng tiêu chuẩn cho tất cả đơn hàng từ',
    en: 'Free standard delivery on all orders from',
  },
  'policy.shipping.promo_threshold': {
    vi: '499.000đ',
    en: '499,000đ',
  },
  'policy.shipping.promo_after': {
    vi: 'trở lên trên toàn quốc.',
    en: 'and above nationwide.',
  },
  'policy.shipping.sec1_title': {
    vi: '1. Thời gian và cước phí vận chuyển',
    en: '1. Delivery Timeframes & Shipping Fees',
  },
  'policy.shipping.col_region': { vi: 'Khu vực', en: 'Region' },
  'policy.shipping.col_eta': { vi: 'Thời gian dự kiến', en: 'Estimated Delivery' },
  'policy.shipping.col_fee': {
    vi: 'Cước phí (Đơn < 499k)',
    en: 'Fee (Orders < 499k)',
  },
  'policy.shipping.row1_region': {
    vi: 'Nội thành TP.HCM & Hà Nội',
    en: 'Inner Ho Chi Minh City & Hanoi',
  },
  'policy.shipping.row1_eta': {
    vi: 'Giao nhanh 2 - 4 tiếng hoặc trong ngày',
    en: 'Express 2–4 hours or same-day delivery',
  },
  'policy.shipping.row1_fee': { vi: '25.000đ', en: '25,000đ' },
  'policy.shipping.row2_region': {
    vi: 'Các tỉnh thành miền Nam / Bắc',
    en: 'Southern & Northern Provinces',
  },
  'policy.shipping.row2_eta': {
    vi: '1 - 2 ngày làm việc',
    en: '1–2 business days',
  },
  'policy.shipping.row2_fee': { vi: '30.000đ', en: '30,000đ' },
  'policy.shipping.row3_region': {
    vi: 'Tuyến huyện / Xã / Vùng xa',
    en: 'Districts, Towns & Remote Areas',
  },
  'policy.shipping.row3_eta': {
    vi: '2 - 4 ngày làm việc',
    en: '2–4 business days',
  },
  'policy.shipping.row3_fee': { vi: '35.000đ', en: '35,000đ' },
  'policy.shipping.sec2_title': {
    vi: '2. Quy định đồng kiểm khi nhận hàng',
    en: '2. Open-Box Inspection Upon Delivery',
  },
  'policy.shipping.sec2_intro_before': {
    vi: 'Để bạn hoàn toàn yên tâm khi mua sắm online, KADY luôn khuyến khích khách hàng',
    en: 'For total peace of mind when shopping online, KADY always encourages customers to',
  },
  'policy.shipping.sec2_intro_bold': {
    vi: 'đồng kiểm mở hộp trước mặt nhân viên giao hàng',
    en: 'unbox and inspect items in the presence of our courier',
  },
  'policy.shipping.check1': {
    vi: 'Kiểm tra đúng mẫu mã, màu sắc, size số đã đặt trên website.',
    en: 'Verify the exact product model, color, and size ordered on our website.',
  },
  'policy.shipping.check2': {
    vi: 'Kiểm tra ngoại quan sản phẩm, tem mác và phụ kiện/quà tặng đi kèm (nếu có).',
    en: 'Inspect the exterior condition, authenticity tags, and included accessories or gifts (if any).',
  },
  'policy.shipping.check3': {
    vi: 'Trường hợp phát hiện hàng bị móp méo, trầy xước do vận chuyển hoặc sai mẫu, quý khách có quyền từ chối nhận hàng mà không tốn bất kỳ chi phí nào.',
    en: 'If you notice transit damage, scratches, or an incorrect item, you may refuse the delivery at zero cost.',
  },
  'policy.shipping.legal': {
    vi: '* Căn cứ theo Nghị định 52/2013/NĐ-CP và Nghị định 85/2021/NĐ-CP về Thương mại điện tử.',
    en: '* Pursuant to Decree 52/2013/ND-CP and Decree 85/2021/ND-CP on E-Commerce.',
  },

  // Tab: Return Policy
  'policy.return.title': {
    vi: 'Chính Sách Đổi Size & Đổi Trả Trong 30 Ngày',
    en: '30-Day Size Exchange & Return Policy',
  },
  'policy.return.subtitle': {
    vi: 'Đổi size tận nơi, thủ tục đơn giản và thuận tiện',
    en: 'Doorstep size exchanges with a simple, hassle-free process',
  },
  'policy.return.banner_bold': {
    vi: 'Dịch vụ Đổi Size Tận Nhà:',
    en: 'Doorstep Size Exchange Service:',
  },
  'policy.return.banner_text': {
    vi: 'Thử giày hoặc đồ tập không vừa vặn? KADY gửi shipper mang size mới đến tận cửa đổi cho bạn, bạn không cần phải ra bưu cục gửi hàng lại.',
    en: 'Ordered shoes or sportswear that do not fit right? KADY sends a courier to your door with the new size — no post office drop-offs required.',
  },
  'policy.return.sec1_title': {
    vi: '1. Điều kiện áp dụng đổi trả',
    en: '1. Return & Exchange Eligibility',
  },
  'policy.return.cond1': {
    vi: 'Sản phẩm còn nguyên tem mác, hộp đựng ban đầu và chưa qua sử dụng / giặt ủi.',
    en: 'Items must keep original tags and packaging intact, unworn and unwashed.',
  },
  'policy.return.cond2_before': {
    vi: 'Thời gian áp dụng trong vòng',
    en: 'Eligible within',
  },
  'policy.return.cond2_days': {
    vi: '30 ngày',
    en: '30 days',
  },
  'policy.return.cond2_after': {
    vi: 'kể từ ngày bạn nhận hàng thành công.',
    en: 'from the date of successful delivery.',
  },
  'policy.return.cond3': {
    vi: 'Được đổi sang size khác cùng mẫu, hoặc đổi sang sản phẩm khác có giá trị tương đương/cao hơn.',
    en: 'Exchange for a different size of the same model, or another item of equal or higher value.',
  },
  'policy.return.sec2_title': {
    vi: '2. Các bước đổi hàng',
    en: '2. How to Exchange an Item',
  },
  'policy.return.step1_badge': { vi: 'Bước 1', en: 'Step 1' },
  'policy.return.step1_title': { vi: 'Liên hệ CSKH', en: 'Contact Support' },
  'policy.return.step1_desc': {
    vi: 'Nhắn Zalo hoặc gọi Hotline thông báo mã đơn và size cần đổi.',
    en: 'Message us on Zalo or call our Hotline with your order ID and desired size.',
  },
  'policy.return.step2_badge': { vi: 'Bước 2', en: 'Step 2' },
  'policy.return.step2_title': { vi: 'Giao size mới', en: 'New Size Dispatch' },
  'policy.return.step2_desc': {
    vi: 'Shipper mang sản phẩm mới đến tận nhà bạn trong 1 - 2 ngày.',
    en: 'Our courier delivers the replacement size to your door within 1–2 days.',
  },
  'policy.return.step3_badge': { vi: 'Bước 3', en: 'Step 3' },
  'policy.return.step3_title': { vi: 'Đổi tại chỗ', en: 'Doorstep Swap' },
  'policy.return.step3_desc': {
    vi: 'Bạn gửi lại sản phẩm không vừa cho shipper mang về là xong.',
    en: 'Simply hand the ill-fitting item back to the courier upon delivery.',
  },
  'policy.return.legal': {
    vi: '* Căn cứ theo Luật Bảo vệ quyền lợi người tiêu dùng số 19/2023/QH15.',
    en: '* Pursuant to the Law on Protection of Consumer Rights No. 19/2023/QH15.',
  },

  // Tab: Warranty Policy
  'policy.warranty.title': {
    vi: 'Chính Sách Bảo Hành Sản Phẩm',
    en: 'Product Warranty Policy',
  },
  'policy.warranty.subtitle': {
    vi: 'Cam kết 100% hàng chính hãng và chế độ bảo hành chu đáo',
    en: '100% authentic guarantee backed by dedicated warranty coverage',
  },
  'policy.warranty.sec1_title': {
    vi: '1. Thời gian bảo hành theo nhóm hàng',
    en: '1. Warranty Duration by Category',
  },
  'policy.warranty.shoes_title': {
    vi: 'Giày thể thao (Running, Cầu lông, Pickleball, Bóng đá):',
    en: 'Athletic Footwear (Running, Badminton, Pickleball, Football):',
  },
  'policy.warranty.shoes_desc': {
    vi: 'Bảo hành bung keo, sút chỉ, đứt gãy đế do lỗi từ nhà sản xuất.',
    en: 'Covers glue separation, stitching defects, and sole fractures caused by manufacturing faults.',
  },
  'policy.warranty.shoes_period': { vi: '6 tháng', en: '6 months' },
  'policy.warranty.racket_title': {
    vi: 'Vợt Cầu lông & Vợt Pickleball:',
    en: 'Badminton Rackets & Pickleball Paddles:',
  },
  'policy.warranty.racket_desc': {
    vi: 'Bảo hành lỗi cấu trúc khung carbon do khuyết tật vật liệu.',
    en: 'Covers structural carbon frame defects resulting from material flaws.',
  },
  'policy.warranty.racket_period': { vi: '3 - 6 tháng', en: '3–6 months' },
  'policy.warranty.apparel_title': {
    vi: 'Quần áo & Phụ kiện tập luyện:',
    en: 'Apparel & Training Accessories:',
  },
  'policy.warranty.apparel_desc': {
    vi: 'Bảo hành đường may, khóa kéo, bong tróc logo in ấn.',
    en: 'Covers seams, zippers, and peeling printed logos.',
  },
  'policy.warranty.apparel_period': { vi: '30 ngày', en: '30 days' },
  'policy.warranty.sec2_title': {
    vi: '2. Trường hợp không thuộc phạm vi bảo hành',
    en: '2. Warranty Exclusions',
  },
  'policy.warranty.excl1': {
    vi: 'Sản phẩm hư hỏng do va đập ngoại lực (cạch vợt, trầy rách bề mặt khi thi đấu sân gạch/bê tông).',
    en: 'Damage caused by external impacts (racket frame clashes, abrasions from rough concrete courts).',
  },
  'policy.warranty.excl2': {
    vi: 'Hao mòn tự nhiên trong quá trình vận động (mòn đinh giày, đứt cước do lực đánh quá mức).',
    en: 'Normal wear and tear during athletic use (worn-out cleats, snapped strings from high-impact play).',
  },
  'policy.warranty.excl3': {
    vi: 'Sản phẩm đã qua tự ý can thiệp, sửa chữa tại các cơ sở bên ngoài.',
    en: 'Items modified or repaired by unauthorized third-party workshops.',
  },
  'policy.warranty.legal': {
    vi: '* Căn cứ theo Điều 21 Luật Bảo vệ quyền lợi người tiêu dùng và Luật Chất lượng sản phẩm, hàng hóa 2007.',
    en: '* Pursuant to Article 21 of the Consumer Rights Law and the Law on Product and Goods Quality 2007.',
  },

  // Tab: Terms of Use
  'policy.terms.title': {
    vi: 'Điều Khoản Sử Dụng Dịch Vụ',
    en: 'Terms of Service',
  },
  'policy.terms.subtitle': {
    vi: 'Quy định về giao dịch và sử dụng website kady.vn',
    en: 'Terms governing transactions and use of kady.vn',
  },
  'policy.terms.sec1_title': {
    vi: '1. Chấp thuận điều khoản',
    en: '1. Acceptance of Terms',
  },
  'policy.terms.sec1_desc': {
    vi: 'Khi truy cập và đặt hàng trên website KADY Sport, khách hàng xác nhận đã đọc, hiểu và đồng ý với các điều khoản mua bán, phương thức thanh toán và giao nhận được công bố công khai.',
    en: 'By accessing and placing orders on KADY Sport, you confirm that you have read, understood, and agreed to our published sales terms, payment methods, and delivery policies.',
  },
  'policy.terms.sec2_title': {
    vi: '2. Giá cả và thông tin đơn hàng',
    en: '2. Pricing & Order Details',
  },
  'policy.terms.sec2_desc': {
    vi: 'Toàn bộ giá bán hiển thị trên website là giá thanh toán cuối cùng tính bằng Đồng Việt Nam (VND). Giá đã bao gồm thuế GTGT (VAT) theo quy định hiện hành và chưa bao gồm phí giao hàng (nếu đơn hàng dưới mức miễn phí ship).',
    en: 'All listed prices are final retail prices in Vietnamese Dong (VND), inclusive of applicable VAT and exclusive of shipping fees (for orders below the free-shipping threshold).',
  },
  'policy.terms.sec3_title': {
    vi: '3. Quyền sở hữu trí tuệ',
    en: '3. Intellectual Property Rights',
  },
  'policy.terms.sec3_desc': {
    vi: 'Toàn bộ nội dung hình ảnh, video sản phẩm, logo thương hiệu và bài viết trên website thuộc quyền sở hữu của KADY Sport. Mọi hành vi sao chép nhằm mục đích thương mại khi chưa có sự chấp thuận đều bị nghiêm cấm theo Luật Sở hữu trí tuệ.',
    en: 'All product photography, videos, brand logos, and editorial content on this website belong to KADY Sport. Commercial reproduction without prior written consent is strictly prohibited under Intellectual Property Law.',
  },
  'policy.terms.legal': {
    vi: '* Căn cứ theo Luật Giao dịch điện tử số 20/2023/QH15 và Bộ luật Dân sự 2015.',
    en: '* Pursuant to the Law on Electronic Transactions No. 20/2023/QH15 and the Civil Code 2015.',
  },

  // Tab: Privacy Policy
  'policy.privacy.title': {
    vi: 'Chính Sách Bảo Mật Thông Tin',
    en: 'Privacy & Data Protection Policy',
  },
  'policy.privacy.subtitle': {
    vi: 'Cam kết bảo vệ dữ liệu cá nhân của khách hàng',
    en: 'Our commitment to safeguarding your personal information',
  },
  'policy.privacy.sec1_title': {
    vi: '1. Mục đích thu thập thông tin',
    en: '1. Purpose of Data Collection',
  },
  'policy.privacy.sec1_desc': {
    vi: 'KADY chỉ thu thập các thông tin tối thiểu cần thiết phục vụ việc hoàn tất đơn đặt hàng gồm: Họ tên, Số điện thoại nhận hàng, Địa chỉ giao nhận và Email (dùng để gửi hóa đơn điện tử và mã tra cứu vận đơn).',
    en: 'KADY collects only the essential information required to fulfill your order: Full Name, Delivery Phone Number, Shipping Address, and Email (used for e-invoices and shipment tracking codes).',
  },
  'policy.privacy.sec2_title': {
    vi: '2. Cam kết không chia sẻ dữ liệu',
    en: '2. No Third-Party Data Sharing',
  },
  'policy.privacy.sec2_desc': {
    vi: 'Chúng tôi cam kết không bán, không chuyển nhượng và không chia sẻ thông tin cá nhân của bạn cho bất kỳ bên thứ ba nào vì mục đích thương mại hay quảng cáo. Dữ liệu địa chỉ nhận hàng chỉ được cung cấp cho đơn vị vận chuyển đối tác để thực hiện giao phát hàng.',
    en: 'We never sell, rent, or trade your personal data to any third party for commercial or advertising purposes. Shipping address details are shared solely with our logistics partners to complete delivery.',
  },
  'policy.privacy.sec3_title': {
    vi: '3. An toàn thanh toán',
    en: '3. Payment Security',
  },
  'policy.privacy.sec3_desc': {
    vi: 'Toàn bộ giao dịch thanh toán trực tuyến qua cổng điện tử đều được mã hóa bằng giao thức bảo mật SSL. Hệ thống không lưu giữ thông tin thẻ ngân hàng hoặc mật khẩu tài khoản thanh toán của khách hàng.',
    en: 'All online payment transactions are encrypted with SSL security protocols. Our system never stores your bank card details or payment account credentials.',
  },
  'policy.privacy.legal': {
    vi: '* Tuân thủ quy định tại Nghị định 13/2023/NĐ-CP về Bảo vệ dữ liệu cá nhân (PDPD) và Luật An toàn thông tin mạng 2015.',
    en: '* Compliant with Decree 13/2023/ND-CP on Personal Data Protection (PDPD) and the Law on Cyber Information Security 2015.',
  },

  // Size Guide Page (/huong-dan-chon-size)
  'size_guide.breadcrumb': {
    vi: 'Hướng dẫn chọn size',
    en: 'Size Guide',
  },
  'size_guide.hero.title': {
    vi: 'Hướng Dẫn Chọn Size Thể Thao Chuẩn Xác',
    en: 'Precision Sports Size & Fit Guide',
  },
  'size_guide.hero.desc': {
    vi: 'Bảng quy đổi kích cỡ chuẩn quốc tế và công cụ tính size nhanh cho Giày chạy bộ, Quần áo tập luyện và Vợt thi đấu tại KADY.',
    en: 'International size conversion charts and an instant size calculator for Running Shoes, Performance Apparel, and Rackets at KADY.',
  },
  'size_guide.sidebar.group_heading': {
    vi: 'Nhóm sản phẩm',
    en: 'Product Category',
  },
  'size_guide.tab.shoes': {
    vi: 'Giày thể thao (Running, Cầu lông)',
    en: 'Athletic Shoes (Running, Badminton)',
  },
  'size_guide.tab.clothing': {
    vi: 'Quần áo tập luyện & Thi đấu',
    en: 'Training & Match Apparel',
  },
  'size_guide.tab.rackets': {
    vi: 'Vợt Cầu lông & Vợt Pickleball',
    en: 'Badminton Rackets & Pickleball Paddles',
  },
  'size_guide.calc.title': {
    vi: 'Tính size nhanh',
    en: 'Quick Size Calculator',
  },
  'size_guide.calc.gender': { vi: 'Giới tính', en: 'Gender' },
  'size_guide.calc.male': { vi: 'Nam', en: 'Men' },
  'size_guide.calc.female': { vi: 'Nữ', en: 'Women' },
  'size_guide.calc.height': { vi: 'Chiều cao', en: 'Height' },
  'size_guide.calc.weight': { vi: 'Cân nặng', en: 'Weight' },
  'size_guide.calc.foot_length': {
    vi: 'Chiều dài bàn chân',
    en: 'Foot Length',
  },
  'size_guide.calc.clothing_result': {
    vi: 'Size quần áo:',
    en: 'Apparel Size:',
  },
  'size_guide.calc.shoe_result': {
    vi: 'Size giày (EU):',
    en: 'Shoe Size (EU):',
  },
  'size_guide.calc.size_prefix': { vi: 'Size', en: 'Size' },
  'size_guide.support.title': {
    vi: 'Vẫn chưa chắc chắn?',
    en: 'Still Not Sure?',
  },
  'size_guide.support.desc_before': {
    vi: 'KADY hỗ trợ',
    en: 'KADY offers',
  },
  'size_guide.support.desc_bold': {
    vi: 'đổi size tận nhà miễn phí trong 30 ngày',
    en: 'free doorstep size exchanges within 30 days',
  },
  'size_guide.support.desc_after': {
    vi: '. Bạn cũng có thể nhắn số đo cho CSKH để được tư vấn phom dáng.',
    en: '. You can also message your measurements to our support team for tailored fit advice.',
  },
  'size_guide.support.zalo': {
    vi: 'Nhắn Zalo tư vấn phom',
    en: 'Chat on Zalo for Fit Advice',
  },

  // Size Guide - Shoes Panel
  'size_guide.shoes.title': {
    vi: 'Bảng Size Giày Thể Thao & Hướng Dẫn Đo Chân',
    en: 'Athletic Shoe Size Chart & Foot Measurement Guide',
  },
  'size_guide.shoes.subtitle': {
    vi: 'Áp dụng cho Giày chạy bộ, Cầu lông, Pickleball và Bóng đá',
    en: 'Applies to Running, Badminton, Pickleball, and Football Shoes',
  },
  'size_guide.shoes.sec1_title': {
    vi: '1. Bảng quy đổi kích thước chuẩn (Unisex)',
    en: '1. Standard Size Conversion Chart (Unisex)',
  },
  'size_guide.shoes.col_cm': {
    vi: 'Chiều dài chân (cm)',
    en: 'Foot Length (cm)',
  },
  'size_guide.shoes.col_eu': { vi: 'Size EU', en: 'EU Size' },
  'size_guide.shoes.col_us': { vi: 'Size US (Nam)', en: 'US Size (Men)' },
  'size_guide.shoes.col_uk': { vi: 'Size UK', en: 'UK Size' },
  'size_guide.shoes.sec2_title': {
    vi: '2. Hướng dẫn đo chiều dài bàn chân tại nhà',
    en: '2. How to Measure Your Foot Length at Home',
  },
  'size_guide.shoes.step1_title': {
    vi: 'Bước 1: Chuẩn bị',
    en: 'Step 1: Prepare',
  },
  'size_guide.shoes.step1_desc': {
    vi: 'Đặt tờ giấy A4 trên sàn sát vào mép tường phẳng. Đứng thẳng lên giấy, gót chân chạm sát tường.',
    en: 'Place an A4 sheet on the floor flush against a flat wall. Stand straight on the paper with your heel touching the wall.',
  },
  'size_guide.shoes.step2_title': {
    vi: 'Bước 2: Đánh dấu',
    en: 'Step 2: Mark',
  },
  'size_guide.shoes.step2_desc': {
    vi: 'Dùng bút chì giữ thẳng đứng, đánh dấu điểm xa nhất của ngón chân dài nhất trên tờ giấy.',
    en: 'Hold a pencil vertically and mark the tip of your longest toe on the paper.',
  },
  'size_guide.shoes.step3_title': {
    vi: 'Bước 3: Đối chiếu',
    en: 'Step 3: Compare',
  },
  'size_guide.shoes.step3_before': {
    vi: 'Đo khoảng cách từ mép giấy đến điểm đánh dấu.',
    en: 'Measure the distance from the paper edge to your mark.',
  },
  'size_guide.shoes.step3_bold': {
    vi: 'Cộng thêm 0.5cm',
    en: 'Add 0.5 cm',
  },
  'size_guide.shoes.step3_after': {
    vi: 'nếu bạn mang tất dệt dày khi chơi thể thao.',
    en: 'if you wear thick athletic socks during play.',
  },
  'size_guide.shoes.note_title': {
    vi: 'Lưu ý quan trọng cho từng môn:',
    en: 'Important Sport-Specific Fit Tips:',
  },
  'size_guide.shoes.note_running_label': {
    vi: 'Giày chạy bộ (Running):',
    en: 'Running Shoes:',
  },
  'size_guide.shoes.note_running_before': {
    vi: 'Khi chạy đường dài, bàn chân có xu hướng giãn nở. Bạn nên chọn tăng thêm',
    en: 'During long-distance runs, your feet naturally swell. Size up by',
  },
  'size_guide.shoes.note_running_bold': {
    vi: '0.5 – 1 size',
    en: '0.5–1 size',
  },
  'size_guide.shoes.note_running_after': {
    vi: 'so với giày đi dạo phố để tránh bị cấn mũi hoặc bầm móng.',
    en: 'compared to casual sneakers to prevent toe jamming or bruised nails.',
  },
  'size_guide.shoes.note_court_label': {
    vi: 'Giày Cầu lông & Pickleball:',
    en: 'Badminton & Pickleball Shoes:',
  },
  'size_guide.shoes.note_court_desc': {
    vi: 'Chọn vừa vặn, ôm chân và có độ khóa gót tốt để giảm chấn thương lật cổ chân khi đổi hướng đột ngột.',
    en: 'Opt for a snug fit with solid heel lockdown to reduce ankle-roll risk during sharp lateral cuts.',
  },

  // Size Guide - Clothing Panel
  'size_guide.clothing.title': {
    vi: 'Bảng Size Quần Áo Tập Luyện & Thi Đấu',
    en: 'Training & Match Apparel Size Chart',
  },
  'size_guide.clothing.subtitle': {
    vi: 'Chuẩn phom dáng Regular Fit và Slim Fit thể thao',
    en: 'Tailored for athletic Regular Fit and Slim Fit silhouettes',
  },
  'size_guide.clothing.men_title': {
    vi: '1. Bảng số đo Nam (Áo & Quần thể thao)',
    en: '1. Men’s Sizing Chart (Tops & Shorts)',
  },
  'size_guide.clothing.women_title': {
    vi: '2. Bảng số đo Nữ (Áo thun, Bra thể thao, Quần legging)',
    en: '2. Women’s Sizing Chart (Tees, Sports Bras, Leggings)',
  },
  'size_guide.clothing.col_size': { vi: 'Size', en: 'Size' },
  'size_guide.clothing.col_height': { vi: 'Chiều cao (cm)', en: 'Height (cm)' },
  'size_guide.clothing.col_weight': { vi: 'Cân nặng (kg)', en: 'Weight (kg)' },
  'size_guide.clothing.col_chest': { vi: 'Vòng ngực (cm)', en: 'Chest (cm)' },
  'size_guide.clothing.col_waist': { vi: 'Vòng eo (cm)', en: 'Waist (cm)' },
  'size_guide.clothing.col_hip': { vi: 'Vòng mông (cm)', en: 'Hips (cm)' },

  // Size Guide - Rackets Panel
  'size_guide.rackets.title': {
    vi: 'Hướng Dẫn Chọn Thông Số Vợt Cầu Lông & Pickleball',
    en: 'Badminton & Pickleball Racket Sizing Guide',
  },
  'size_guide.rackets.subtitle': {
    vi: 'Lựa chọn đúng trọng lượng và chu vi cán giúp hạn chế chấn thương cổ tay',
    en: 'Choosing the right weight and grip size helps prevent wrist strain',
  },
  'size_guide.rackets.sec1_title': {
    vi: '1. Trọng lượng vợt Cầu lông (Ký hiệu chữ U)',
    en: '1. Badminton Racket Weight (U Rating)',
  },
  'size_guide.rackets.u3_title': { vi: '3U (85 - 89 gram)', en: '3U (85–89 g)' },
  'size_guide.rackets.u3_desc': {
    vi: 'Trọng lượng đầm tay, lực đập cầu uy lực. Phù hợp cho nam giới có lực cổ tay khỏe hoặc vận động viên phong trào.',
    en: 'Head-solid feel for powerful smashes. Best suited for players with strong wrists or intermediate/advanced attackers.',
  },
  'size_guide.rackets.u4_title': { vi: '4U (80 - 84 gram)', en: '4U (80–84 g)' },
  'size_guide.rackets.u4_bold': {
    vi: 'Phổ biến nhất tại Việt Nam (80% người chơi).',
    en: 'Most popular weight (80% of players).',
  },
  'size_guide.rackets.u4_desc': {
    vi: 'Cân bằng hoàn hảo giữa tấn công đập cầu và phòng thủ phản tạt.',
    en: 'Ideal balance between attacking smashes and agile defensive drives.',
  },
  'size_guide.rackets.u5_title': { vi: '5U (75 - 79 gram)', en: '5U (75–79 g)' },
  'size_guide.rackets.u5_desc': {
    vi: 'Trọng lượng siêu nhẹ, linh hoạt xoay sở trên lưới. Rất thích hợp cho nữ giới hoặc người mới bắt đầu tập luyện.',
    en: 'Ultra-lightweight for quick net exchanges. Great for beginners or players seeking effortless maneuverability.',
  },
  'size_guide.rackets.sec2_title': {
    vi: '2. Chu vi cán tay cầm (Ký hiệu chữ G)',
    en: '2. Grip Circumference (G Rating)',
  },
  'size_guide.rackets.sec2_intro': {
    vi: 'Ký hiệu số G càng lớn thì cán cầm càng nhỏ:',
    en: 'Higher G numbers indicate a thinner grip handle:',
  },
  'size_guide.rackets.g5_desc': {
    vi: 'Cán tiêu chuẩn vừa vặn với kích thước bàn tay trung bình của người Việt Nam.',
    en: 'Standard grip circumference suited for average hand sizes.',
  },
  'size_guide.rackets.g6_desc': {
    vi: 'Cán nhỏ, phù hợp với người tay nhỏ hoặc người thích quấn thêm nhiều lớp bọc cán êm tay.',
    en: 'Slimmer grip ideal for smaller hands or players who layer extra overgrips for cushioning.',
  },
  'size_guide.rackets.sec3_title': {
    vi: '3. Vợt Pickleball (Độ dày lõi và Trọng lượng)',
    en: '3. Pickleball Paddles (Core Thickness & Weight)',
  },
  'size_guide.rackets.pb_light_label': {
    vi: '• Vợt nhẹ (7.3 - 7.8 oz):',
    en: '• Lightweight (7.3–7.8 oz):',
  },
  'size_guide.rackets.pb_light_desc': {
    vi: 'Phù hợp cho người chơi ưu tiên kiểm soát bóng tinh tế (Dink shot), giảm mỏi khớp vai và cổ tay.',
    en: 'Designed for soft touch and precise dink control while minimizing shoulder and wrist fatigue.',
  },
  'size_guide.rackets.pb_mid_label': {
    vi: '• Vợt trung bình (7.9 - 8.4 oz):',
    en: '• Midweight (7.9–8.4 oz):',
  },
  'size_guide.rackets.pb_mid_desc': {
    vi: 'Lựa chọn đa năng, vừa có lực đánh sâu (Drive), vừa có độ ổn định khi đỡ bóng nhanh ở vạch Kitchen.',
    en: 'Versatile all-court option balancing deep drive power with stability during fast volleys at the Kitchen line.',
  },

  // Brand Marquee tooltip
  'home.brands.view_brand': {
    vi: 'Xem tất cả sản phẩm của {brand}',
    en: 'View all products by {brand}',
  },
};
