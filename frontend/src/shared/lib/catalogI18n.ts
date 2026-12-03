export type SupportedLang = 'vi' | 'en';

const normalizeKey = (raw: string): string =>
  (raw || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

const SPORT_EN_MAP: Record<string, string> = {
  'pickleball': 'Pickleball',
  'chạy bộ': 'Running',
  'cầu lông': 'Badminton',
  'đá bóng': 'Football / Soccer',
  'bóng đá': 'Football / Soccer',
  'bóng chuyền': 'Volleyball',
  'gym & fitness': 'Gym & Fitness',
  'gym & đa dụng': 'Gym & Fitness',
  'đa dụng': 'Gym & Fitness',
  'gym': 'Gym & Fitness',
  'dã ngoại': 'Outdoor',
  'dã ngoại / cắm trại': 'Outdoor',
  'phụ kiện chung': 'General Accessories',
  'phụ kiện': 'Accessories',
};

const PRODUCT_TYPE_EN_MAP: Record<string, string> = {
  'quần áo': 'Apparel',
  'giày dép': 'Footwear',
  'giày': 'Footwear',
  'thiết bị': 'Equipment',
  'dụng cụ': 'Equipment',
  'phụ kiện': 'Accessories',
};

const CATEGORY_EN_MAP: Record<string, string> = {
  // Pickleball
  'quần áo pickleball': 'Pickleball Apparel',
  'giày pickleball': 'Pickleball Shoes',
  'vợt pickleball': 'Pickleball Paddles',
  'phụ kiện pickleball': 'Pickleball Accessories',

  // Chạy bộ
  'giày chạy bộ': 'Running Shoes',
  'đồ chạy thoáng khí': 'Breathable Running Apparel',
  'quần áo chạy bộ': 'Running Apparel',
  'đai chạy & bình nước': 'Running Belts & Water Bottles',

  // Cầu lông
  'vợt cầu lông': 'Badminton Rackets',
  'giày cầu lông': 'Badminton Shoes',
  'quần áo cầu lông': 'Badminton Apparel',
  'quấn cán & túi vợt': 'Grips & Racket Bags',

  // Đá bóng
  'giày đá bóng sân cỏ': 'Football Cleats & Turf Shoes',
  'giày đá bóng': 'Football Shoes',
  'quần áo thi đấu': 'Match Kits & Jerseys',
  'quần áo đá bóng': 'Football Apparel',
  'quả bóng đá': 'Footballs',
  'bọc ống đồng & vớ': 'Shin Guards & Socks',

  // Bóng chuyền
  'giày bóng chuyền': 'Volleyball Shoes',
  'quần áo bóng chuyền': 'Volleyball Apparel',
  'quả bóng chuyền': 'Volleyballs',
  'băng bảo vệ gối': 'Knee Pads',

  // Gym & Fitness
  'đồ tập gym & yoga': 'Gym & Yoga Apparel',
  'dụng cụ kháng lực': 'Resistance Equipment',
  'thảm tập & bình nước': 'Yoga Mats & Water Bottles',
  'tạ & dụng cụ tập': 'Weights & Training Gear',

  // Dã ngoại
  'giày trekking & leo núi': 'Trekking & Hiking Shoes',
  'balo trợ lực': 'Hiking Backpacks',
  'lều & dụng cụ outdoor': 'Tents & Outdoor Gear',
  'lều cắm trại': 'Camping Tents',

  // Phụ kiện chung
  'vớ thể thao dệt kim': 'Knit Sports Socks',
  'balo / túi thể thao': 'Sports Backpacks & Bags',
  'mũ / nón năng động': 'Active Caps & Hats',
  'băng gối / lót giày': 'Knee Braces & Insoles',

  // Fallback chung
  'sản phẩm thể thao': 'Sports Gear',
  'đồ thể thao': 'Sports Gear',
  'thể thao': 'Sports',
  'thể thao chung': 'General Sports',
};

const GENDER_EN_MAP: Record<string, string> = {
  'nam': 'Men',
  'nữ': 'Women',
  'unisex': 'Unisex',
  'trẻ em': 'Kids',
};

const COLOR_EN_MAP: Record<string, string> = {
  'đen': 'Black',
  'trắng': 'White',
  'xanh navy': 'Navy',
  'navy': 'Navy',
  'xanh dương': 'Blue',
  'xanh': 'Blue',
  'đỏ': 'Red',
  'xám': 'Gray',
  'vàng': 'Yellow',
  'cam': 'Orange',
  'xanh lá': 'Green',
  'lá': 'Green',
  'hồng': 'Pink',
  'tím': 'Purple',
};

const SIZE_EN_MAP: Record<string, string> = {
  'tiêu chuẩn': 'Standard',
  'freesize': 'One Size',
};

const TIER_EN_MAP: Record<string, string> = {
  'đồng': 'Bronze',
  'bạc': 'Silver',
  'vàng': 'Gold',
  'bạch kim': 'Platinum',
  'kim cương': 'Diamond',
};

/**
 * Map tên hiển thị Môn thể thao sang tiếng Anh (chỉ dùng để HIỂN THỊ, KHÔNG thay đổi giá trị query API).
 */
export function translateSportDisplay(sport: string, lang: SupportedLang): string {
  const raw = (sport || '').trim();
  if (!raw) return raw;
  if (lang === 'vi') {
    return raw === 'Đa dụng' ? 'Gym & Fitness' : raw;
  }
  const key = normalizeKey(raw);
  if (SPORT_EN_MAP[key]) return SPORT_EN_MAP[key];
  if (key.includes('chạy')) return 'Running';
  if (key.includes('đá bóng') || key.includes('bóng đá')) return 'Football / Soccer';
  if (key.includes('cầu lông')) return 'Badminton';
  if (key.includes('pickleball')) return 'Pickleball';
  if (key.includes('bóng chuyền')) return 'Volleyball';
  if (key.includes('gym') || key.includes('đa dụng')) return 'Gym & Fitness';
  if (key.includes('dã ngoại') || key.includes('cắm trại')) return 'Outdoor';
  if (key.includes('phụ kiện chung')) return 'General Accessories';
  if (key.includes('phụ kiện')) return 'Accessories';
  return raw;
}

/**
 * Map tên hiển thị Loại sản phẩm sang tiếng Anh (chỉ dùng để HIỂN THỊ).
 */
export function translateProductTypeDisplay(productType: string, lang: SupportedLang): string {
  const raw = (productType || '').trim();
  if (!raw || lang === 'vi') return raw;
  const key = normalizeKey(raw);
  return PRODUCT_TYPE_EN_MAP[key] || raw;
}

/**
 * Map tên hiển thị Danh mục con / Danh mục trên thẻ sản phẩm sang tiếng Anh (chỉ dùng để HIỂN THỊ).
 */
export function translateCategoryDisplay(category: string, lang: SupportedLang): string {
  const raw = (category || '').trim();
  if (!raw || lang === 'vi') return raw;
  const key = normalizeKey(raw);
  if (CATEGORY_EN_MAP[key]) return CATEGORY_EN_MAP[key];
  if (PRODUCT_TYPE_EN_MAP[key]) return PRODUCT_TYPE_EN_MAP[key];
  if (SPORT_EN_MAP[key]) return SPORT_EN_MAP[key];
  return raw;
}

/**
 * Map danh sách nhiều giá trị ngăn cách bằng dấu phẩy (VD: "Đá bóng,Bóng chuyền") sang nhãn hiển thị.
 */
export function translateCommaList(
  rawCsv: string,
  mapper: (item: string) => string
): string {
  return rawCsv
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map(mapper)
    .join(', ');
}

export function translateGenderDisplay(gender: string, lang: SupportedLang): string {
  const raw = (gender || '').trim();
  if (!raw || lang === 'vi') return raw;
  return GENDER_EN_MAP[normalizeKey(raw)] || raw;
}

export function translateColorDisplay(color: string, lang: SupportedLang): string {
  const raw = (color || '').trim();
  if (!raw || lang === 'vi') return raw;
  return COLOR_EN_MAP[normalizeKey(raw)] || raw;
}

export function translateSizeDisplay(size: string, lang: SupportedLang): string {
  const raw = (size || '').trim();
  if (!raw || lang === 'vi') return raw;
  return SIZE_EN_MAP[normalizeKey(raw)] || raw;
}

export function translateTierDisplay(tier: string, lang: SupportedLang): string {
  const raw = (tier || '').trim();
  if (!raw || lang === 'vi') return raw;
  return TIER_EN_MAP[normalizeKey(raw)] || raw;
}

