import type { DemoSportSample } from './visualSearchTypes';

export const SPORTS_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80';

export const DEMO_SPORT_SAMPLES: DemoSportSample[] = [
  {
    id: 'sample-volleyball',
    productId: 'B0009J155Q',
    title: 'Băng Bảo Vệ Gối Bóng Chuyền ASICS Unisex',
    sport: 'Bóng chuyền',
    imageUrl: 'https://images-na.ssl-images-amazon.com/images/I/41FMP-IiCnL.jpg',
  },
  {
    id: 'sample-badminton',
    productId: 'B0027G8A70',
    title: 'Ống Cầu Lông Yonex Mavis 2000',
    sport: 'Cầu lông',
    imageUrl: 'https://images-na.ssl-images-amazon.com/images/I/51RusfidHYL.jpg',
  },
  {
    id: 'sample-football',
    productId: 'B000067R1G',
    title: 'Quả Bóng Đá Franklin F100',
    sport: 'Đá bóng',
    imageUrl: 'https://images-na.ssl-images-amazon.com/images/I/51n7mAIyTpL.jpg',
  },
  {
    id: 'sample-running',
    productId: 'B000EN292A',
    title: 'Mũ Chạy Bộ Headsweats Chuyên Dụng',
    sport: 'Chạy bộ',
    imageUrl: 'https://images-na.ssl-images-amazon.com/images/I/41-gyiZ7%2BWL.jpg',
  },
  {
    id: 'sample-pickleball',
    productId: 'B000YGGQL2',
    title: 'Vợt Pickleball Diller Tournament',
    sport: 'Pickleball',
    imageUrl: 'https://images-na.ssl-images-amazon.com/images/I/41KdrVAzxWL.jpg',
  },
  {
    id: 'sample-outdoor',
    productId: 'B00005BAIB',
    title: 'Đệm Hơi Dã Ngoại Intex Fabric Camping',
    sport: 'Dã ngoại',
    imageUrl: 'https://images-na.ssl-images-amazon.com/images/I/41fFoZYr98L.jpg',
  },
];

const IMAGE_URL_EXT_REGEX = /\.(jpeg|jpg|png|webp|gif)($|\?)/i;
const IMG_SRC_HTML_REGEX = /<img[^>]+src=["']([^"']+)["']/i;

export function isSupportedImageUrl(text: string): boolean {
  const trimmed = text.trim();
  if (
    !trimmed.startsWith('http://') &&
    !trimmed.startsWith('https://') &&
    !trimmed.startsWith('data:image/')
  ) {
    return false;
  }
  return IMAGE_URL_EXT_REGEX.test(trimmed) || trimmed.startsWith('data:image/');
}

export function extractImageSrcFromHtml(html: string): string | null {
  if (!html) return null;
  const match = html.match(IMG_SRC_HTML_REGEX);
  const src = match?.[1]?.trim();
  if (!src) return null;
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('data:image/')
  ) {
    return src;
  }
  return null;
}

export function computeDiscountedPrice(price: number, discountPercent?: number): number {
  if (discountPercent && discountPercent > 0) {
    return price * (1 - discountPercent / 100);
  }
  return price;
}

export function formatVndPrice(price: number): string {
  return `${price.toLocaleString('vi-VN')}đ`;
}

