"use client";

import { CheckCircle, Star } from "lucide-react";
import type { PublicOrderItem } from "@/modules/public/thanh-toan/types";
import type { ReviewingItem } from "./types";

interface OrderItemReviewButtonProps {
  item: PublicOrderItem;
  orderId: string;
  onReview: (item: ReviewingItem) => void;
  onViewReview?: (item: ReviewingItem) => void;
}

export default function OrderItemReviewButton({
  item,
  orderId,
  onReview,
  onViewReview,
}: OrderItemReviewButtonProps) {
  if (!item.product_id) return null;
  const action = item.is_reviewed ? onViewReview : onReview;
  if (!action) return null;
  const target = {
    productId: item.product_id,
    productName: item.product_name || item.name || "Sản phẩm",
    size: item.size,
    color: item.color,
    imageUrl: item.image_url || item.image,
    orderId,
  };
  const title = item.is_reviewed ? "Xem lại đánh giá" : "Đánh giá sản phẩm";

  return (
    <button
      type="button"
      aria-label={`${title} ${target.productName}`}
      onClick={() => action(target)}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
        item.is_reviewed
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
      }`}
    >
      {item.is_reviewed ? <CheckCircle size={14} /> : <Star size={14} className="fill-current" />}
      {title}
    </button>
  );
}
