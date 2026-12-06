'use client';

import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { useLanguage } from '@/shared/context/LanguageContext';

interface ProductVariantSelectorProps {
  colors?: string[];
  selectedColor: string;
  onSelectColor: (color: string) => void;
  availableSizes: string[];
  selectedSize: string;
  onSelectSize: (size: string) => void;
  onOpenSizeGuide: () => void;
  getSizeStock: (size: string) => number;
  hasVariants: boolean;
  quantity: number;
  effectiveStock: number;
  onChangeQuantity: (nextQty: number) => void;
  onDecrementQuantity: () => void;
  onIncrementQuantity: () => void;
  errorMsg: string;
}

export default function ProductVariantSelector({
  colors,
  selectedColor,
  onSelectColor,
  availableSizes,
  selectedSize,
  onSelectSize,
  onOpenSizeGuide,
  getSizeStock,
  hasVariants,
  quantity,
  effectiveStock,
  onChangeQuantity,
  onDecrementQuantity,
  onIncrementQuantity,
  errorMsg,
}: ProductVariantSelectorProps) {
  const { t, translateColor, translateSize } = useLanguage();
  const [editingDraft, setEditingDraft] = useState<string | null>(null);
  const displayValue = editingDraft ?? String(quantity);

  const isOutOfStock = effectiveStock <= 0;
  const canDecrement = !isOutOfStock && quantity > 1;
  const canIncrement = !isOutOfStock && quantity < effectiveStock;

  const commitQuantity = () => {
    if (editingDraft === null) return;
    const trimmed = editingDraft.trim();
    setEditingDraft(null);

    const parsed = parseInt(trimmed, 10);
    if (!trimmed || Number.isNaN(parsed) || parsed < 1) {
      onChangeQuantity(1);
      return;
    }

    if (effectiveStock > 0 && parsed > effectiveStock) {
      onChangeQuantity(effectiveStock);
      notifications.show({
        title: t('product.variant.stock_limit_title'),
        message: t('product.variant.stock_limit_msg').replace('{stock}', String(effectiveStock)),
        color: 'orange',
      });
      return;
    }

    onChangeQuantity(parsed);
  };
  return (
    <>
      {errorMsg && (
        <div className="p-2.5 bg-red-50 text-red-600 rounded-lg text-xs font-medium border border-red-100 flex items-center gap-2">
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {errorMsg}
        </div>
      )}

      {/* Bộ chọn Màu sắc (Kiểu ô chọn có dấu tích) */}
      {colors && colors.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <h3 className="text-xs font-bold text-slate-900">
              {t('product.variant.color')} <span className="text-red-500">*</span>
              {selectedColor && (
                <span className="ml-1.5 font-semibold text-blue-600">
                  ({translateColor(selectedColor)})
                </span>
              )}
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => {
              const isSelected = selectedColor === color;
              return (
                <button
                  type="button"
                  key={color}
                  onClick={() => onSelectColor(color)}
                  className={`relative h-9 px-3.5 text-xs md:text-sm font-medium rounded-lg border transition-all flex items-center justify-center cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/50 text-blue-700 font-bold shadow-2xs'
                      : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {translateColor(color)}
                  {isSelected && (
                    <span className="absolute -top-1 -right-1 bg-blue-600 text-white rounded-full p-0.5">
                      <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bộ chọn Kích cỡ (Kiểu ô chọn có dấu tích) */}
      {availableSizes.length > 0 && (
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <h3 className="text-xs font-bold text-slate-900">
            {t('product.variant.size')} <span className="text-red-500">*</span>
            {selectedSize && (
              <span className="ml-1.5 font-semibold text-blue-600">
                ({translateSize(selectedSize)})
              </span>
            )}
          </h3>
          <button
            type="button"
            onClick={onOpenSizeGuide}
            className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {t('product.variant.size_guide')}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {availableSizes.map((size) => {
            const sizeStock = getSizeStock(size);
            const outOfStock = sizeStock <= 0;
            const isSelected = selectedSize === size;

            return (
              <button
                type="button"
                key={size}
                disabled={outOfStock}
                onClick={() => {
                  if (!outOfStock) onSelectSize(size);
                }}
                className={`relative h-9 px-3.5 text-xs md:text-sm font-medium rounded-lg border transition-all flex items-center justify-center cursor-pointer ${
                  outOfStock
                    ? 'border-slate-200 text-slate-300 bg-slate-50 line-through cursor-not-allowed opacity-60'
                    : isSelected
                    ? 'border-blue-600 bg-blue-50/50 text-blue-700 font-bold shadow-2xs'
                    : 'border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {translateSize(size)}
                {isSelected && !outOfStock && (
                  <span className="absolute -top-1 -right-1 bg-blue-600 text-white rounded-full p-0.5">
                    <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  </span>
                )}
                {outOfStock ? (
                  <span className="absolute -top-1.5 -right-1 bg-rose-500 text-white text-[8px] font-bold px-1 rounded-full">
                    {t('product.variant.sold_out_badge')}
                  </span>
                ) : selectedColor && hasVariants && sizeStock <= 5 ? (
                  <span className="absolute -top-1.5 -right-1 bg-amber-500 text-white text-[8px] font-bold px-1 rounded-full">
                    {t('product.variant.left_prefix')} {sizeStock}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* Tùy chọn Số lượng & Tồn kho chung 1 hàng */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <span className="text-xs font-bold text-slate-900">{t('product.variant.quantity')}</span>
          <div className={`flex items-center border border-slate-200 rounded-lg bg-slate-50 overflow-hidden h-8 sm:h-9 ${isOutOfStock ? 'opacity-60' : ''}`}>
            <button
              type="button"
              disabled={!canDecrement}
              onClick={() => {
                setEditingDraft(null);
                onDecrementQuantity();
              }}
              aria-label={t('product.variant.decrease_aria')}
              className="w-7 sm:w-8 h-full flex items-center justify-center text-slate-600 hover:bg-slate-200 font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              -
            </button>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              disabled={isOutOfStock}
              value={displayValue}
              aria-label={t('product.variant.qty_input_aria')}
              onChange={(e) => {
                const sanitized = e.target.value.replace(/[^0-9]/g, '');
                if (e.target.value !== sanitized) {
                  e.target.value = sanitized;
                }
                setEditingDraft(sanitized);
              }}
              onBlur={commitQuantity}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  e.currentTarget.blur();
                  return;
                }
                const allowedControlKeys = [
                  'Backspace',
                  'Delete',
                  'Tab',
                  'Escape',
                  'ArrowLeft',
                  'ArrowRight',
                  'Home',
                  'End',
                ];
                if (
                  allowedControlKeys.includes(e.key) ||
                  ((e.ctrlKey || e.metaKey) && ['a', 'c', 'v', 'x', 'z'].includes(e.key.toLowerCase()))
                ) {
                  return;
                }
                if (!/^[0-9]$/.test(e.key)) {
                  e.preventDefault();
                }
              }}
              className="w-10 sm:w-12 h-full text-center font-bold text-xs text-slate-900 bg-white border-x border-slate-200 focus:outline-none focus:bg-blue-50/70 tabular-nums disabled:bg-slate-100 disabled:text-slate-400"
            />
            <button
              type="button"
              disabled={!canIncrement}
              onClick={() => {
                setEditingDraft(null);
                onIncrementQuantity();
              }}
              aria-label={t('product.variant.increase_aria')}
              className="w-7 sm:w-8 h-full flex items-center justify-center text-slate-600 hover:bg-slate-200 font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            >
              +
            </button>
          </div>
        </div>

        <div className="text-[11px] sm:text-xs shrink-0">
          {effectiveStock <= 0 ? (
            <span className="text-rose-500 font-bold bg-rose-50 px-2 py-1 rounded">
              {t('product.variant.out_of_stock_badge')}
            </span>
          ) : (
            <span className="text-slate-500 font-medium">
              {t('product.variant.stock_left_prefix') ? `${t('product.variant.stock_left_prefix')} ` : ''}
              <strong className="text-slate-800">{effectiveStock}</strong>{' '}
              {t('product.variant.stock_left_suffix')}
            </span>
          )}
        </div>
      </div>
    </>
  );
}
