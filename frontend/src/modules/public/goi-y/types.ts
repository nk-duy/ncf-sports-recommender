import type { AIExplanation } from "@/shared/types/aiExplanation";

export interface RecProduct {
  product_id: string;
  name: string;
  price: number;
  image_url: string;
  product_type?: string;
  sport_type?: string;
  category?: string[];
  brand?: string;
  rating?: number;
  reviews_count?: number;
  discount_percent?: number;
  sizes?: string[];
  colors?: string[];
  stock?: number;
  is_hidden?: boolean;
  is_deleted?: boolean;
  ai_explanation?: AIExplanation;
}

export interface LatentRadarAxis {
  sport_type: string;
  ncf_affinity: number;
  visual_affinity: number;
  combined_affinity: number;
  sample_count?: number;
  is_interested?: boolean;
}

export interface FilterTab {
  id: string;
  label: string;
  labelKey: string;
}

export const SPORT_TABS: FilterTab[] = [
  { id: "all", label: "Tất cả", labelKey: "rec.sport.all" },
  { id: "Pickleball", label: "Pickleball", labelKey: "rec.sport.pickleball" },
  { id: "Cầu lông", label: "Cầu lông", labelKey: "rec.sport.badminton" },
  { id: "Chạy bộ", label: "Chạy bộ", labelKey: "rec.sport.running" },
  { id: "Đá bóng", label: "Đá bóng", labelKey: "rec.sport.football" },
  { id: "Bóng chuyền", label: "Bóng chuyền", labelKey: "rec.sport.volleyball" },
  { id: "Gym & Fitness", label: "Gym & Fitness", labelKey: "rec.sport.gym" },
  { id: "Dã ngoại", label: "Dã ngoại", labelKey: "rec.sport.outdoor" },
  { id: "Phụ kiện chung", label: "Phụ kiện chung", labelKey: "rec.sport.accessories" },
];

export const SPORT_LABEL_KEY_MAP: Record<string, string> = {
  "Pickleball": "rec.sport.pickleball",
  "Cầu lông": "rec.sport.badminton",
  "Chạy bộ": "rec.sport.running",
  "Đá bóng": "rec.sport.football",
  "Bóng chuyền": "rec.sport.volleyball",
  "Gym & Fitness": "rec.sport.gym",
  "Đa dụng": "rec.sport.gym",
  "Dã ngoại": "rec.sport.outdoor",
  "Phụ kiện chung": "rec.sport.accessories",
};

export const TYPE_TABS: FilterTab[] = [
  { id: "all", label: "Tất cả loại", labelKey: "rec.type.all" },
  { id: "equipment", label: "Dụng cụ / Thiết bị", labelKey: "rec.type.equipment" },
  { id: "shoes", label: "Giày dép", labelKey: "rec.type.shoes" },
  { id: "clothes", label: "Quần áo", labelKey: "rec.type.clothes" },
  { id: "accessories", label: "Phụ kiện", labelKey: "rec.type.accessories" },
];

export const DEFAULT_SPORTS_IMAGE =
  "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80";
