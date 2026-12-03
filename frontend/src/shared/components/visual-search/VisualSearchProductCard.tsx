'use client';

import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import {
  SPORTS_FALLBACK_IMAGE,
  computeDiscountedPrice,
  formatVndPrice,
} from './visualSearchHelpers';
import type { VisualSearchProduct } from './visualSearchTypes';

interface VisualSearchProductCardProps {
  product: VisualSearchProduct;
  onNavigate: (productId: string) => void;
}

export default function VisualSearchProductCard({
  product,
  onNavigate,
}: VisualSearchProductCardProps) {
  const { t, translateSport } = useLanguage();

  const matchPercent = product.ai_explanation?.match_percent || 92;
  const salePrice = computeDiscountedPrice(product.price, product.discount_percent);
  const sportLabel = product.sport_type
    ? translateSport(product.sport_type)
    : t('visual_search.default_sport');

  return (
    <Link
      href={`/san-pham/${product.product_id}`}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(product.product_id);
      }}
      className="group relative flex flex-col rounded-2xl border border-slate-200 bg-white hover:border-blue-500 hover:shadow-md transition-all overflow-hidden p-2.5 sm:p-3 cursor-pointer"
    >
      {/* Huy hiệu Độ tương đồng xanh lá ở góc trên trái ảnh */}
      <div className="absolute top-4 left-4 z-10">
        <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-600 text-white shadow-xs">
          {t('visual_search.match_label')} {matchPercent}%
        </span>
      </div>

      {/* Ảnh sản phẩm vuông */}
      <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-50 mb-2 border border-slate-100">
        <img
          src={product.image_url}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => {
            e.currentTarget.onerror = null;
            e.currentTarget.src = SPORTS_FALLBACK_IMAGE;
          }}
        />
      </div>

      {/* Chi tiết sản phẩm */}
      <div className="flex-1 flex flex-col justify-between">
        <div>
          <div className="mb-1">
            <span className="text-[10px] font-bold uppercase text-slate-500 truncate block">
              {sportLabel}
            </span>
          </div>

          {/* Tên sản phẩm tối đa 2 dòng không bị cắt khuất */}
          <h4 className="text-xs font-semibold text-slate-800 line-clamp-2 leading-snug min-h-[2.4rem] pb-0.5 group-hover:text-blue-600 transition-colors">
            {product.name}
          </h4>

          {/* Đánh giá sao thực tế */}
          <div className="mt-1 flex items-center gap-1 text-[11px]">
            {(product.reviews_count ?? 0) > 0 ? (
              <>
                <Star size={11} className="fill-amber-400 text-amber-400 shrink-0" />
                <span className="text-amber-600 font-bold">
                  {Number(product.rating ?? 0).toFixed(1)}
                </span>
                <span className="text-slate-400 font-normal text-[10px]">
                  ({product.reviews_count})
                </span>
              </>
            ) : (
              <span className="text-[10.5px] text-slate-400 font-normal">
                {t('visual_search.no_reviews')}
              </span>
            )}
          </div>

          {/* Giá bán nổi bật màu đỏ */}
          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
            <span className="text-xs sm:text-sm font-bold text-red-600">
              {formatVndPrice(salePrice)}
            </span>
            {(product.discount_percent ?? 0) > 0 && (
              <span className="text-[10px] text-slate-400 line-through">
                {formatVndPrice(product.price)}
              </span>
            )}
          </div>
        </div>

        {/* Nút Xem chi tiết */}
        <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-blue-600">
          <span className="group-hover:underline">{t('visual_search.view_detail')}</span>
          <div className="w-5 h-5 rounded-md bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center transition-colors">
            <ArrowRight size={11} />
          </div>
        </div>
      </div>
    </Link>
  );
}

