'use client';

import { useEffect, useState } from 'react';
import ProductCard, { type Product } from '@/modules/public/san-pham/components/ProductCard';
import AiXRayToggle from '@/shared/components/AiXRayToggle';
import { useLanguage } from '@/shared/context/LanguageContext';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { Package } from 'lucide-react';
import type { RawRecommendationItem } from '../types';

interface ProductRecommendationsProps {
  productId?: string;
  sportType?: string;
  productType?: string;
}

export default function ProductRecommendations({ productId, sportType }: ProductRecommendationsProps) {
  const { t, translateSport } = useLanguage();
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [impressionId, setImpressionId] = useState<string>('');

  useEffect(() => {
    let active = true;
    const fetchRecommendations = async () => {
      try {
        setLoadingRecs(true);
        const token = localStorage.getItem('kady_customer_token') || localStorage.getItem('token');
        const headers: Record<string, string> = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const params = new URLSearchParams();
        params.append('top_k', '8');
        if (productId) {
          params.append('current_product_id', productId);
        }
        if (sportType) {
          params.append('sport_type', sportType);
        }

        const apiUrl = resolveApiBaseUrl();
        const res = await fetch(`${apiUrl}/recommendations/?${params.toString()}`, {
          headers,
        });
        if (res.ok) {
          const data: RawRecommendationItem[] = await res.json();
          const processedRecs: Product[] = data.map((p) => {
            const discountPercent = p.discount_percent || 0;
            const salePrice =
              discountPercent > 0 ? Math.round(p.price * (1 - discountPercent / 100)) : p.price;
            return {
              id: p.product_id,
              name: p.name,
              category:
                p.category && p.category.length > 0 ? p.category[0] : p.sport_type || 'THỂ THAO',
              price: salePrice,
              originalPrice:
                discountPercent > 0 ? `${p.price.toLocaleString('vi-VN')}đ` : undefined,
              rating: p.rating || 0,
              reviewsCount: p.reviews_count || 0,
              imageUrl: p.image_url,
              discountLabel: discountPercent > 0 ? `-${discountPercent}%` : undefined,
              discountPercent: discountPercent > 0 ? discountPercent : undefined,
              ai_explanation: p.ai_explanation,
            };
          });

          if (active) {
            setRecommendations(processedRecs);
          }

          // Ghi nhận lượt hiển thị trực tuyến (Impression Logging)
          if (processedRecs.length > 0) {
            fetch(`${apiUrl}/recommendations/log-impression`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                source: 'product_detail',
                recommended_product_ids: processedRecs.map((p) => String(p.id || '')),
              }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((resp: { impression_id?: string } | null) => {
                if (active && resp?.impression_id) {
                  setImpressionId(resp.impression_id);
                }
              })
              .catch(() => {});
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        if (active) {
          setLoadingRecs(false);
        }
      }
    };

    fetchRecommendations();
    return () => {
      active = false;
    };
  }, [productId, sportType]);

  const handleProductClick = (id: string) => {
    if (impressionId) {
      const apiUrl = resolveApiBaseUrl();
      fetch(`${apiUrl}/recommendations/track-click`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impression_id: impressionId,
          product_id: id,
        }),
      }).catch(() => {});
    }
  };

  return (
    <div className="mt-12 mb-8 w-full max-w-full overflow-x-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 flex items-center gap-2">
            <svg className="w-5 h-5 sm:w-6 sm:h-6 text-red-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            {t('product.recs.title')}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            {sportType
              ? t('product.recs.subtitle_sport').replace('{sport}', translateSport(sportType))
              : t('product.recs.subtitle_default')}
          </p>
        </div>
        <div className="shrink-0 self-start sm:self-auto">
          <AiXRayToggle />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-4 md:gap-6">
        {loadingRecs ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="bg-gray-100 rounded-xl h-72 sm:h-80 animate-pulse" />
          ))
        ) : recommendations.length > 0 ? (
          recommendations.map((product) => {
            const pid = String(product.id || '');
            return (
              <div key={pid} onClick={() => handleProductClick(pid)}>
                <ProductCard product={product} />
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-12 px-4 text-center bg-gray-50/70 rounded-2xl border border-gray-100 space-y-2">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-1">
              <Package size={20} />
            </div>
            <p className="text-sm font-semibold text-gray-700">{t('product.recs.empty_title')}</p>
            <p className="text-xs text-gray-500">{t('product.recs.empty_desc')}</p>
          </div>
        )}
      </div>
    </div>
  );
}
