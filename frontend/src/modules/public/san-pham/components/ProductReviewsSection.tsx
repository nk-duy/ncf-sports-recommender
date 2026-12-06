'use client';

import { useLanguage } from '@/shared/context/LanguageContext';
import { useProductReviews, ReviewItem } from '../hooks/useProductReviews';
import ReviewsSummaryHeader from './ReviewsSummaryHeader';
import ReviewListItem from './ReviewListItem';

export type { ReviewItem };

interface ProductReviewsSectionProps {
  productId: string;
  rating?: number;
  reviewsCount?: number;
  productName: string;
}

export default function ProductReviewsSection({
  productId,
}: ProductReviewsSectionProps) {
  const { t } = useLanguage();
  const {
    reviews,
    loading,
    activeFilter,
    setActiveFilter,
    isExpanded,
    setIsExpanded,
    totalCount,
    avgRating,
    starCounts,
    getPercentage,
    filteredReviews,
  } = useProductReviews(productId);

  const reviewsWithImagesCount = reviews.filter((r) => r.images && r.images.length > 0).length;
  const visibleReviews = isExpanded ? filteredReviews : filteredReviews.slice(0, 2);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mt-5">
      <ReviewsSummaryHeader
        totalCount={totalCount}
        avgRating={avgRating}
        starCounts={starCounts}
        getPercentage={getPercentage}
        reviewsWithImagesCount={reviewsWithImagesCount}
        activeFilter={activeFilter}
        onSelectFilter={setActiveFilter}
      />

      {/* Danh sách các bài nhận xét thực tế */}
      <div className="divide-y divide-gray-100">
        {loading ? (
          <div className="py-12 text-center text-gray-400">{t('product.reviews.loading')}</div>
        ) : filteredReviews.length === 0 ? (
          <div className="py-12 text-center text-gray-500 font-medium">
            {reviews.length === 0
              ? t('product.reviews.empty_list')
              : t('product.reviews.empty_filtered')}
          </div>
        ) : (
          visibleReviews.map((rev) => <ReviewListItem key={rev.id} review={rev} />)
        )}
      </div>

      {/* Nút Xem thêm / Thu gọn bình luận */}
      {!loading && filteredReviews.length > 2 && (
        <div className="pt-6 border-t border-gray-100 flex justify-center">
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-gray-200 hover:border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm font-semibold shadow-2xs transition-all cursor-pointer"
          >
            {isExpanded ? (
              <>
                <span>{t('product.reviews.collapse')}</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                </svg>
              </>
            ) : (
              <>
                <span>
                  {t('product.reviews.show_more').replace(
                    '{count}',
                    String(filteredReviews.length - 2)
                  )}
                </span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
