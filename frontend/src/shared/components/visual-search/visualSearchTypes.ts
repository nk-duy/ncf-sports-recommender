import type { AIExplanation } from '@/shared/types/aiExplanation';

export interface VisualSearchProduct {
  product_id: string;
  name: string;
  price: number;
  image_url: string;
  sport_type?: string;
  product_type?: string;
  rating?: number;
  reviews_count?: number;
  discount_percent?: number;
  ai_explanation?: AIExplanation;
}

export interface DemoSportSample {
  id: string;
  productId: string;
  title: string;
  sport: string;
  imageUrl: string;
}

export interface VisualSearchPayload {
  image_base64?: string;
  reference_product_id?: string;
  sport_type?: string;
  filename?: string;
  top_k?: number;
}

export interface VisualSearchApiResponse {
  products?: VisualSearchProduct[];
}

export interface VisualSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFile?: File | null;
}

export type ActiveImageLabel =
  | { kind: 'custom'; value: string }
  | { kind: 'i18n'; key: string };

