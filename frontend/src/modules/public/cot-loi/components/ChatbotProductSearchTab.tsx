'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, ShoppingCart, Star, X, Loader2, PackageSearch } from 'lucide-react';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { useLanguage } from '@/shared/context/LanguageContext';
import type { QuickAddProduct } from '@/shared/components/QuickAddToCartModal';

const PRODUCT_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=400&q=80';

interface ApiProductItem {
  product_id: string;
  name: string;
  price: number;
  discount_percent?: number;
  image_url: string;
  sport_type?: string | null;
  product_type?: string | null;
  rating?: number;
  stock?: number;
  sizes?: string[];
  colors?: string[];
  variants?: QuickAddProduct['variants'];
}

const QUICK_SPORT_FILTERS = [
  { id: '', labelKey: 'rec.sport.all' },
  { id: 'Pickleball', labelKey: 'rec.sport.pickleball' },
  { id: 'Cầu lông', labelKey: 'rec.sport.badminton' },
  { id: 'Đá bóng', labelKey: 'rec.sport.football' },
  { id: 'Chạy bộ', labelKey: 'rec.sport.running' },
  { id: 'Bóng chuyền', labelKey: 'rec.sport.volleyball' },
  { id: 'Gym & Fitness', labelKey: 'rec.sport.gym' },
  { id: 'Dã ngoại', labelKey: 'rec.sport.outdoor' },
];

interface ChatbotProductSearchTabProps {
  onCloseChat: () => void;
  onQuickAdd: (prod: QuickAddProduct) => void;
}

export default function ChatbotProductSearchTab({
  onCloseChat,
  onQuickAdd,
}: ChatbotProductSearchTabProps) {
  const { t, translateSport } = useLanguage();
  const [query, setQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState('');
  const [items, setItems] = useState<ApiProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ limit: '12' });
        if (query.trim()) params.set('search', query.trim());
        if (selectedSport) params.set('sport_type', selectedSport);
        const res = await fetch(`${resolveApiBaseUrl()}/products/?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          setItems([]);
          return;
        }
        const data = (await res.json()) as ApiProductItem[];
        setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setItems([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedSport]);

  const handleOpenQuickAdd = (item: ApiProductItem) => {
    const disc = Number(item.discount_percent || 0);
    onQuickAdd({
      product_id: item.product_id,
      name: item.name,
      price: item.price,
      original_price: disc > 0 ? item.price : undefined,
      discount_percent: disc,
      image_url: item.image_url,
      sizes: item.sizes || [],
      colors: item.colors || [],
      stock: item.stock ?? 0,
      variants: item.variants,
      sport_type: item.sport_type || undefined,
      product_type: item.product_type || undefined,
    });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50/70">
      {/* Thanh tìm kiếm & chip bộ môn */}
      <div className="px-3 pt-2 pb-2.5 bg-white border-b border-slate-100 space-y-2 shrink-0">
        <div className="relative flex items-center">
          <Search size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('chatbot.search.placeholder')}
            className="w-full h-9 pl-8 pr-8 rounded-xl bg-slate-100 focus:bg-white border border-transparent focus:border-blue-500 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('search.clear_title')}
              className="absolute right-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_SPORT_FILTERS.map((sp) => {
            const active = selectedSport === sp.id;
            return (
              <button
                key={sp.id || 'all'}
                type="button"
                onClick={() => setSelectedSport(sp.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                }`}
              >
                {t(sp.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Danh sách kết quả sản phẩm */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 account-scrollbar">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 size={20} className="animate-spin text-blue-600" />
            <span className="text-xs font-medium">{t('chatbot.search.loading')}</span>
          </div>
        ) : items.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-1.5">
            <PackageSearch size={28} className="mx-auto text-slate-300" />
            <p className="text-xs font-bold text-slate-700">{t('chatbot.search.empty_title')}</p>
            <p className="text-[11px] text-slate-500">{t('chatbot.search.empty_desc')}</p>
          </div>
        ) : (
          <>
            <div className="text-[11px] text-slate-500 font-medium px-0.5">
              {items.length} {t('chatbot.search.results_count')}
            </div>
            {items.map((item) => {
              const disc = Number(item.discount_percent || 0);
              const finalPrice =
                disc > 0 ? Math.round(item.price * (1 - disc / 100)) : Math.round(item.price);
              return (
                <div
                  key={item.product_id}
                  className="bg-white border border-slate-200/90 hover:border-blue-300 rounded-xl p-2 flex items-center gap-2.5 shadow-2xs transition-all group"
                >
                  <Link
                    href={`/san-pham/${item.product_id}`}
                    onClick={onCloseChat}
                    className="relative w-14 h-14 rounded-lg overflow-hidden bg-white border border-slate-100 p-1 shrink-0"
                  >
                    <img
                      src={item.image_url || PRODUCT_FALLBACK_IMG}
                      alt={item.name}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = PRODUCT_FALLBACK_IMG;
                      }}
                    />
                    {disc > 0 && (
                      <span className="absolute top-0.5 left-0.5 bg-red-600 text-white text-[9px] font-bold px-1 rounded">
                        -{disc}%
                      </span>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      {item.sport_type && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 truncate max-w-[110px]">
                          {translateSport(item.sport_type)}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 shrink-0">
                        <Star size={10} className="fill-amber-400 text-amber-400" />
                        {Number(item.rating || 4.6).toFixed(1)}
                      </span>
                    </div>

                    <Link
                      href={`/san-pham/${item.product_id}`}
                      onClick={onCloseChat}
                      className="text-xs font-semibold text-slate-900 hover:text-blue-600 line-clamp-1 leading-snug transition-colors"
                      title={item.name}
                    >
                      {item.name}
                    </Link>

                    <div className="flex items-center justify-between gap-1 mt-1">
                      <div className="flex items-baseline gap-1.5 min-w-0">
                        <span className="text-xs font-extrabold text-red-600 tabular-nums">
                          {finalPrice.toLocaleString('vi-VN')}đ
                        </span>
                        {disc > 0 && (
                          <span className="text-[10px] text-slate-400 line-through tabular-nums">
                            {Math.round(item.price).toLocaleString('vi-VN')}đ
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Link
                          href={`/san-pham/${item.product_id}`}
                          onClick={onCloseChat}
                          title={t('chatbot.card.view_title')}
                          className="h-6 px-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold inline-flex items-center transition-colors"
                        >
                          {t('chatbot.card.view')}
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleOpenQuickAdd(item)}
                          title={t('chatbot.card.add_title')}
                          className="h-6 px-2 rounded-md bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-[10.5px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <ShoppingCart size={11} />
                          <span>{t('chatbot.card.add')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

