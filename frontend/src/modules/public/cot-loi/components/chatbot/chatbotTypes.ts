export type SalutationType = 'anh' | 'chi' | 'skip';

export type ChatbotTabType = 'consult' | 'search';

export interface ChatbotUserProfile {
  name: string;
  salutation: SalutationType;
}

export interface ChatbotProductCardData {
  product_id: string;
  name: string;
  price: number;
  catalog_price: number;
  discount_percent: number;
  final_price: number;
  image_url: string;
  sport_type?: string | null;
  product_type?: string | null;
  rating: number | null;
  stock: number;
  sizes: string[];
  colors: string[];
  variants: QuickAddProduct['variants'];
  preferred_size?: string | null;
  preferred_color?: string | null;
}

export interface ChatbotSearchContext {
  sport_type?: string | null;
  product_type?: string | null;
  keyword?: string | null;
  size?: string | null;
  color?: string | null;
  gender?: 'nam' | 'nu' | null;
  min_price?: number | null;
  max_price?: number | null;
  promo_only: boolean;
}

export interface ChatbotSizeContext {
  height_cm?: number | null;
  weight_kg?: number | null;
  gender?: 'nam' | 'nu' | null;
  sport_type?: string | null;
}

export interface ChatbotVoucherCardData {
  code: string;
  discount_type: string;
  discount_value: number;
  min_order_value: number;
  max_discount?: number | null;
  description: string;
}

export interface ChatbotSizeAdviceData {
  gender_label?: string | null;
  clothing_size?: string | null;
  shoe_eu?: string | null;
  shoe_us?: string | null;
  note: string;
}

export interface ChatbotApiResponse {
  intent: string;
  reply: string;
  products: ChatbotProductCardData[];
  vouchers: ChatbotVoucherCardData[];
  size_advice?: ChatbotSizeAdviceData | null;
  search_context?: ChatbotSearchContext | null;
  size_context?: ChatbotSizeContext | null;
  suggested_replies: string[];
  latency_ms: number;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'bot';
  text: string;
  products?: ChatbotProductCardData[];
  vouchers?: ChatbotVoucherCardData[];
  sizeAdvice?: ChatbotSizeAdviceData | null;
  suggestedReplies?: string[];
  latencyMs?: number;
}

export interface ProductAdvisorChatbotProps {
  isOpen: boolean;
  onMinimize: () => void;
  onClose: () => void;
}

import type { QuickAddProduct } from '@/shared/components/QuickAddToCartModal';

