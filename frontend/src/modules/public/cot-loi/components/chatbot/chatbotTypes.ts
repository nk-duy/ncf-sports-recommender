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
  discount_percent: number;
  final_price: number;
  image_url: string;
  sport_type?: string | null;
  product_type?: string | null;
  rating: number;
  stock: number;
  sizes: string[];
  colors: string[];
  match_percent: number;
  ai_reason?: string | null;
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

