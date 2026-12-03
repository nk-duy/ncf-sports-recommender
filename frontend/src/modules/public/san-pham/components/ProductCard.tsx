"use client";

import React, { useState, useSyncExternalStore } from "react";
import styles from "./ProductCard.module.css";
import Link from "next/link";
import { Heart, Star } from "lucide-react";
import { useWishlistStore } from "@/shared/store/wishlistStore";
import { useAiXRayStore } from "@/shared/store/aiXRayStore";
import { notifications } from "@mantine/notifications";
import { AIExplanation } from "@/shared/types/aiExplanation";
import AiXRayInspector from "@/shared/components/AiXRayInspector";
import { useLanguage } from "@/shared/context/LanguageContext";

// Định nghĩa kiểu dữ liệu (TypeScript) cho 1 sản phẩm
export interface Product {
  id?: string | number;
  product_id?: string;
  name: string;
  category?: string | string[];
  price: string | number;
  originalPrice?: string;
  rating?: number;
  reviewsCount?: number;
  reviews_count?: number;
  imageUrl?: string;
  image_url?: string;
  discountLabel?: string;
  discountPercent?: number;
  discount_percent?: number;
  secondaryLabel?: string;
  sold?: number;
  total?: number;
  ai_explanation?: AIExplanation;
}

const emptySubscribe = () => () => {};
const FALLBACK_IMG = "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80";

export default function ProductCard({ product }: { product: Product; isPromo?: boolean }) {
  const { t, translateCategory } = useLanguage();
  const displayId = String(product.id || product.product_id || "");
  const displayImage = product.imageUrl || product.image_url || FALLBACK_IMG;
  const displayPrice = typeof product.price === "number" ? product.price.toLocaleString("vi-VN") + "đ" : product.price;
  const numericPrice =
    typeof product.price === "number"
      ? product.price
      : parseInt(String(product.price).replace(/\D/g, "")) || 0;

  // Only show the first category to prevent long wrapping text
  const rawCategory =
    Array.isArray(product.category) && product.category.length > 0
      ? product.category[0]
      : product.category;
  const displayCategory = rawCategory ? translateCategory(String(rawCategory)) : "";

  const discountVal = product.discount_percent ?? product.discountPercent ?? 0;
  const reviewsCount = product.reviews_count ?? product.reviewsCount ?? 0;

  const { toggleItem, isWishlisted } = useWishlistStore();
  const { isXRayActive } = useAiXRayStore();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [heartAnim, setHeartAnim] = useState(false);

  const wishlisted = mounted && isWishlisted(displayId);
  const showXRayDetails = mounted && isXRayActive;

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!displayId) return;
    const added = toggleItem({
      product_id: displayId,
      name: product.name,
      price: numericPrice,
      image_url: displayImage,
      category: String(displayCategory || ""),
      original_price: product.originalPrice,
      discount_percent: discountVal || undefined,
      discount_label: product.discountLabel,
    });
    setHeartAnim(true);
    setTimeout(() => setHeartAnim(false), 600);
    notifications.show({
      message: added
        ? t("catalog.wishlist_added", "Đã thêm vào danh sách yêu thích")
        : t("catalog.wishlist_removed", "Đã xóa khỏi yêu thích"),
      color: added ? "red" : "gray",
      autoClose: 2000,
    });
  };

  return (
    <Link href={`/san-pham/${displayId}`} className={styles.card}>
      <div className={styles.imageWrapper}>
        <img
          alt={product.name}
          className={styles.image}
          src={displayImage}
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = FALLBACK_IMG;
          }}
        />
        <div className="absolute top-2 right-2 z-10 flex flex-col items-end gap-1">
          {showXRayDetails && product.ai_explanation?.match_percent ? (
            <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-blue-600 text-white text-[9.5px] sm:text-[10px] font-bold shadow-sm tabular-nums">
              {product.ai_explanation.match_percent}% {t("xray.match", "Phù hợp")}
            </span>
          ) : product.discountLabel ? (
            <span className={styles.badgePrimary}>{product.discountLabel}</span>
          ) : null}
          {showXRayDetails && product.ai_explanation?.is_cross_sport_discovery && (
            <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-slate-800 text-white text-[9px] sm:text-[10px] font-bold shadow-sm">
              {t("xray.cross_sport", "Khám phá Liên bộ môn")}
            </span>
          )}
        </div>
        {/* Wishlist heart button */}
        {mounted && displayId && (
          <button
            onClick={handleWishlist}
            aria-label={
              wishlisted
                ? t("catalog.wishlist_remove_aria", "Xóa khỏi yêu thích")
                : t("catalog.wishlist_add_aria", "Thêm vào yêu thích")
            }
            className={`absolute top-2 left-2 z-10 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all duration-200 shadow-sm
              ${
                wishlisted
                  ? "bg-rose-50 border border-rose-200 scale-110 shadow-rose-200/50"
                  : "bg-white/90 text-gray-400 hover:text-rose-500 hover:bg-white"
              } ${heartAnim ? "scale-125" : ""}`}
          >
            <Heart
              size={13}
              className={wishlisted ? "fill-rose-500 text-rose-500" : "text-gray-400 hover:text-rose-500"}
            />
          </button>
        )}
      </div>

      <div className={styles.content}>
        {displayCategory && <div className={styles.category}>{displayCategory}</div>}

        <h3 className={styles.title}>{product.name}</h3>

        {/* Đánh giá sao thực tế */}
        <div className="flex items-center gap-1 mb-1.5 text-[11px] tabular-nums">
          {reviewsCount > 0 ? (
            <>
              <Star size={12} className="fill-amber-400 text-amber-400 shrink-0" />
              <span className="font-bold text-amber-600">{Number(product.rating ?? 0).toFixed(1)}</span>
              <span className="text-slate-400 font-normal">({reviewsCount})</span>
            </>
          ) : (
            <span className="text-[11px] text-slate-400 font-normal">
              {t("catalog.no_reviews", "Chưa có đánh giá")}
            </span>
          )}
        </div>

        {/* AI Explanation Reason (chỉ hiển thị khi bật X-Ray) */}
        {showXRayDetails && product.ai_explanation?.reason && (
          <div className="mb-2">
            <span
              className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-blue-600 bg-blue-50/80 px-1.5 sm:px-2 py-0.5 rounded max-w-full font-medium border border-blue-100/60 leading-tight"
              title={product.ai_explanation.reason}
            >
              <span className="line-clamp-2 sm:truncate">{product.ai_explanation.reason}</span>
            </span>
          </div>
        )}

        {/* AI X-Ray Inspector Box */}
        {showXRayDetails && product.ai_explanation && (
          <div className="mb-2">
            <AiXRayInspector explanation={product.ai_explanation} />
          </div>
        )}

        <div className={styles.footer}>
          <div className={styles.priceWrapper}>
            <span className={`${styles.price} tabular-nums`}>{displayPrice}</span>
            {product.originalPrice && (
              <div className="flex items-center gap-1 ml-1">
                <span className={`${styles.originalPrice} tabular-nums`}>{product.originalPrice}</span>
                {discountVal > 0 && (
                  <span className="text-[9.5px] sm:text-[10px] font-bold bg-red-100 text-red-600 px-1 py-0.2 rounded tabular-nums">
                    -{discountVal}%
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
