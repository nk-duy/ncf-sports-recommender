'use client';

import { CheckCircle2 } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import VisualSearchProductCard from './VisualSearchProductCard';
import type { VisualSearchProduct } from './visualSearchTypes';

interface VisualSearchResultsPanelProps {
  products: VisualSearchProduct[];
  loading: boolean;
  pasteNoticeKey: string | null;
  errorKey: string | null;
  onRetry: () => void;
  onNavigateProduct: (productId: string) => void;
}

export default function VisualSearchResultsPanel({
  products,
  loading,
  pasteNoticeKey,
  errorKey,
  onRetry,
  onNavigateProduct,
}: VisualSearchResultsPanelProps) {
  const { t } = useLanguage();

  return (
    <div className="md:col-span-8 flex flex-col h-full min-h-0 bg-white">
      {/* Thanh tiêu đề kết quả cố định */}
      <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white">
        <div className="flex items-center gap-2">
          <span className="text-xs sm:text-sm font-bold text-slate-900">
            {t('visual_search.results_title')}
          </span>
          <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
            {products.length} {t('visual_search.results_count')}
          </span>
        </div>
      </div>

      {/* Khu vực cuộn độc lập cho kết quả */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 pr-2 sm:pr-4 space-y-3">
        {/* Thông báo dán ảnh thành công */}
        {pasteNoticeKey && (
          <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200 shadow-2xs">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            <span>{t(pasteNoticeKey)}</span>
          </div>
        )}

        {/* Thông báo lỗi nếu có */}
        {errorKey && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between">
            <span>{t(errorKey)}</span>
            <button
              type="button"
              onClick={onRetry}
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold hover:bg-red-700 cursor-pointer shrink-0 ml-3"
            >
              {t('visual_search.retry')}
            </button>
          </div>
        )}

        {/* Trạng thái tải dữ liệu */}
        {loading ? (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center py-16 space-y-3">
            <div className="w-10 h-10 rounded-full border-3 border-blue-600 border-t-transparent animate-spin" />
            <p className="text-xs font-bold text-slate-800">
              {t('visual_search.loading_title')}
            </p>
            <p className="text-[11px] text-slate-500">
              {t('visual_search.loading_subtitle')}
            </p>
          </div>
        ) : products.length > 0 ? (
          /* Lưới kết quả sản phẩm: 2 cột mobile, 3 cột desktop */
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {products.map((product) => (
              <VisualSearchProductCard
                key={product.product_id}
                product={product}
                onNavigate={onNavigateProduct}
              />
            ))}
          </div>
        ) : (
          <div className="h-full min-h-[250px] flex flex-col items-center justify-center text-center text-slate-400 text-xs py-12">
            <p>{t('visual_search.empty_title')}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {t('visual_search.empty_subtitle')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

