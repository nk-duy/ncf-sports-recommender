'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import { formatVND } from '@/shared/lib/cart';
import type { AIExplanation } from '@/shared/types/aiExplanation';
import AiXRayInspector from '@/shared/components/AiXRayInspector';

export interface CartRecProduct {
  product_id: string;
  name: string;
  price: number;
  image_url: string;
  rating?: number;
  reviews_count?: number;
  sizes?: string[];
  colors?: string[];
  stock?: number;
  discount_percent?: number;
  is_hidden?: boolean;
  ai_explanation?: AIExplanation;
}

const CART_REC_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80';

interface CartRecProductCardProps {
  product: CartRecProduct;
  inCart?: boolean;
  isXRayActive: boolean;
  onTrackClick: (productId: string) => void;
  onQuickAdd?: (product: CartRecProduct) => void;
}

export default function CartRecProductCard({
  product: p,
  isXRayActive,
  onTrackClick,
}: CartRecProductCardProps) {
  const discount = p.discount_percent || 0;
  const hasDiscount = discount > 0;
  const salePrice = hasDiscount ? Math.round(p.price * (1 - discount / 100)) : p.price;

  return (
    <div className="group flex flex-col justify-between bg-white rounded-xl border border-gray-100 overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200">
      <div>
        <Link
          href={`/san-pham/${p.product_id}`}
          onClick={() => onTrackClick(p.product_id)}
          className="relative block aspect-square bg-gray-50 overflow-hidden"
        >
          <img
            src={p.image_url || CART_REC_FALLBACK_IMG}
            alt={p.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = CART_REC_FALLBACK_IMG;
            }}
          />
          <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 items-start">
            {isXRayActive && p.ai_explanation?.match_percent ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold shadow-sm tabular-nums">
                {p.ai_explanation.match_percent}% Phù hợp
              </span>
            ) : null}
            {hasDiscount && (
              <span className="bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums">
                -{p.discount_percent}%
              </span>
            )}
          </div>
        </Link>
        <div className="p-3">
          <Link
            href={`/san-pham/${p.product_id}`}
            onClick={() => onTrackClick(p.product_id)}
            className="text-sm font-medium text-gray-900 line-clamp-2 hover:text-blue-600 transition-colors min-h-[2.5rem] leading-snug"
            title={p.name}
          >
            {p.name}
          </Link>

          {isXRayActive && p.ai_explanation?.reason && (
            <div className="mt-1.5 mb-1">
              <span
                className="inline-flex items-center gap-1 text-[10px] text-blue-600 bg-blue-50/80 px-1.5 py-0.5 rounded max-w-full font-medium border border-blue-100/60 leading-tight"
                title={p.ai_explanation.reason}
              >
                <span className="line-clamp-2 sm:truncate">{p.ai_explanation.reason}</span>
              </span>
            </div>
          )}

          {isXRayActive && p.ai_explanation && (
            <div className="my-2">
              <AiXRayInspector explanation={p.ai_explanation} />
            </div>
          )}

          <div className="flex items-center gap-1 mt-1.5 text-xs tabular-nums">
            {(p.reviews_count ?? 0) > 0 ? (
              <>
                <Star size={12} className="text-amber-400 fill-amber-400 shrink-0" />
                <span className="font-semibold text-amber-600">{Number(p.rating ?? 0).toFixed(1)}</span>
                <span className="text-gray-400">({p.reviews_count})</span>
              </>
            ) : (
              <span className="text-[11px] text-gray-400">Chưa có đánh giá</span>
            )}
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-base font-bold text-blue-600 tabular-nums">{formatVND(salePrice)}</span>
            {hasDiscount && (
              <span className="text-xs text-gray-400 line-through tabular-nums">{formatVND(p.price)}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}