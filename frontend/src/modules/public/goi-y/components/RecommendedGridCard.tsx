"use client";

import React from "react";
import Link from "next/link";
import { Heart, Star } from "lucide-react";
import { useAiXRayStore } from "@/shared/store/aiXRayStore";
import { useLanguage } from "@/shared/context/LanguageContext";
import AiXRayInspector from "@/shared/components/AiXRayInspector";
import { DEFAULT_SPORTS_IMAGE, SPORT_LABEL_KEY_MAP, type RecProduct } from "../types";

interface RecommendedGridCardProps {
  product: RecProduct;
  mounted: boolean;
  wishlisted: boolean;
  onToggleWishlist: (e: React.MouseEvent, p: RecProduct) => void;
  onQuickAdd?: (e: React.MouseEvent, p: RecProduct) => void;
}

export default function RecommendedGridCard({
  product,
  mounted,
  wishlisted,
  onToggleWishlist,
}: RecommendedGridCardProps) {
  const { t, translateSport } = useLanguage();
  const pid = product.product_id;
  const discount = product.discount_percent || 0;
  const salePrice = discount > 0 ? product.price * (1 - discount / 100) : product.price;
  const { isXRayActive } = useAiXRayStore();
  const showXRayDetails = mounted && isXRayActive;

  const displaySport = product.sport_type
    ? SPORT_LABEL_KEY_MAP[product.sport_type]
      ? t(SPORT_LABEL_KEY_MAP[product.sport_type], product.sport_type)
      : translateSport(product.sport_type)
    : t("rec.card.default_sport");

  return (
    <div className="group bg-white rounded-2xl border border-slate-200/80 hover:border-blue-400 hover:shadow-xl hover:shadow-slate-200/50 transition-all duration-300 flex flex-col overflow-hidden relative">
      {/* Image Container: nền trắng + object-contain p-3 để không cắt viền quần áo, túi và vợt */}
      <Link href={`/san-pham/${pid}`} className="relative block w-full aspect-square overflow-hidden bg-white border-b border-slate-100">
        <img
          src={product.image_url || DEFAULT_SPORTS_IMAGE}
          alt={product.name}
          className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = DEFAULT_SPORTS_IMAGE;
          }}
        />

        {/* Top-left AI Match, Cross-Sport Discovery (chỉ khi bật X-Ray) & Discount Badges */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1 items-start">
          {showXRayDetails && product.ai_explanation?.match_percent ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold shadow-sm tabular-nums">
              {product.ai_explanation.match_percent}% {t("xray.match")}
            </span>
          ) : null}
          {showXRayDetails && product.ai_explanation?.is_cross_sport_discovery && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 text-white text-[10px] font-bold shadow-sm">
              {t("xray.cross_sport")}
            </span>
          )}
          {discount > 0 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-black uppercase shadow-sm">
              -{discount}%
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        {mounted && (
          <button
            onClick={(e) => onToggleWishlist(e, product)}
            aria-label={wishlisted ? t("catalog.wishlist_remove_aria") : t("catalog.wishlist_add_aria")}
            className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 backdrop-blur-md shadow-sm ${
              wishlisted
                ? "bg-red-500 text-white scale-110"
                : "bg-white/90 text-slate-400 hover:text-red-500 hover:bg-white"
            }`}
          >
            <Heart size={14} className={wishlisted ? "fill-white" : ""} />
          </button>
        )}
      </Link>

      {/* Body Content */}
      <div className="p-4 flex-1 flex flex-col">
        {/* Category & Rating */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
          <span className="truncate">{displaySport}</span>
          {(product.reviews_count ?? 0) > 0 ? (
            <span className="flex items-center gap-1 text-amber-500 font-bold shrink-0 normal-case tracking-normal tabular-nums">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{Number(product.rating ?? 0).toFixed(1)}</span>
              <span className="text-slate-400 font-normal text-[10px]">({product.reviews_count})</span>
            </span>
          ) : (
            <span className="text-[10px] font-normal normal-case tracking-normal text-slate-400 shrink-0">
              {t("catalog.no_reviews")}
            </span>
          )}
        </div>

        {/* Product Name */}
        <Link
          href={`/san-pham/${pid}`}
          className="font-bold text-slate-800 text-sm line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors mb-2"
        >
          {product.name}
        </Link>

        {/* AI Explanation Reason (chỉ hiển thị khi bật X-Ray) */}
        {showXRayDetails && product.ai_explanation?.reason && (
          <div className="mb-2">
            <span
              className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-blue-600 bg-blue-50/80 px-2 py-0.5 rounded max-w-full font-medium border border-blue-100/60 leading-tight"
              title={product.ai_explanation.reason}
            >
              <span className="line-clamp-2 sm:truncate">{product.ai_explanation.reason}</span>
            </span>
          </div>
        )}

        {/* AI X-Ray Inspector Box */}
        {showXRayDetails && product.ai_explanation && (
          <div className="mb-2.5">
            <AiXRayInspector explanation={product.ai_explanation} />
          </div>
        )}

        {/* Price */}
        <div className="mt-auto pt-2 border-t border-slate-100">
          <div className="flex items-baseline gap-2">
            <span className="text-base sm:text-lg font-black text-slate-900 font-mono">
              {salePrice.toLocaleString("vi-VN")}đ
            </span>
            {discount > 0 && (
              <span className="text-xs text-slate-400 line-through font-medium">
                {product.price.toLocaleString("vi-VN")}đ
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}