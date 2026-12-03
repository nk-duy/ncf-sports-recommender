'use client';

import { useState } from 'react';
import { AlertTriangle, TrendingUp } from 'lucide-react';

interface ProductPricingStockSectionProps {
  importPrice: number;
  price: number;
  stock: number;
  onChangeImportPrice: (value: number) => void;
  onChangePrice: (value: number) => void;
  onChangeStock: (value: number) => void;
}

export default function ProductPricingStockSection({
  importPrice,
  price,
  stock,
  onChangeImportPrice,
  onChangePrice,
  onChangeStock,
}: ProductPricingStockSectionProps) {
  const [isImportPriceFocused, setIsImportPriceFocused] = useState(false);
  const [isPriceFocused, setIsPriceFocused] = useState(false);
  const [isStockFocused, setIsStockFocused] = useState(false);

  const isLoss = importPrice > 0 && price > 0 && price < importPrice;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Giá nhập</label>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={
                isImportPriceFocused
                  ? importPrice === 0
                    ? ''
                    : String(importPrice)
                  : importPrice > 0
                    ? importPrice.toLocaleString('vi-VN')
                    : ''
              }
              onFocus={(e) => {
                setIsImportPriceFocused(true);
                e.target.select();
              }}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, '');
                onChangeImportPrice(raw === '' ? 0 : parseInt(raw, 10));
              }}
              onBlur={() => setIsImportPriceFocused(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              placeholder="0"
              className="w-full px-3.5 py-2.5 pr-12 border border-gray-300 rounded-xl text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400 pointer-events-none">
              VNĐ
            </span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">Giá bán *</label>
          <div className="relative">
            <input
              required
              type="text"
              inputMode="numeric"
              value={
                isPriceFocused
                  ? price === 0
                    ? ''
                    : String(price)
                  : price > 0
                    ? price.toLocaleString('vi-VN')
                    : ''
              }
              onFocus={(e) => {
                setIsPriceFocused(true);
                e.target.select();
              }}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, '');
                onChangePrice(raw === '' ? 0 : parseInt(raw, 10));
              }}
              onBlur={() => setIsPriceFocused(false)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.currentTarget.blur();
                }
              }}
              placeholder="0"
              className={`w-full px-3.5 py-2.5 pr-12 border rounded-xl text-sm font-bold focus:ring-2 outline-none ${
                isLoss
                  ? 'border-rose-400 bg-rose-50/40 text-rose-700 focus:ring-rose-500'
                  : 'border-gray-300 text-blue-600 focus:ring-blue-500'
              }`}
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400 pointer-events-none">
              VNĐ
            </span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Số lượng tồn kho *
          </label>
          <input
            required
            type="number"
            min={0}
            placeholder="0"
            value={isStockFocused ? (stock === 0 ? '' : String(stock)) : String(stock)}
            onFocus={(e) => {
              setIsStockFocused(true);
              e.target.select();
            }}
            onBlur={() => setIsStockFocused(false)}
            onChange={(e) => {
              const rawVal = e.target.value === '' ? 0 : Number(e.target.value);
              onChangeStock(rawVal);
            }}
            className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm font-bold text-blue-600 focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
      </div>

      {/* Cảnh báo khi Giá bán < Giá nhập hoặc hiển thị Lợi nhuận dự kiến */}
      {price > 0 &&
        importPrice > 0 &&
        (isLoss ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <span className="font-bold">Cảnh báo lỗ vốn:</span> Giá bán (
              <strong>{price.toLocaleString('vi-VN')} VNĐ</strong>) đang thấp hơn Giá nhập (
              <strong>{importPrice.toLocaleString('vi-VN')} VNĐ</strong>). Lỗ dự kiến:{' '}
              <strong className="text-rose-700">
                {(price - importPrice).toLocaleString('vi-VN')} VNĐ
              </strong>{' '}
              / sản phẩm. Vui lòng kiểm tra kỹ trước khi lưu!
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-emerald-800 text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <TrendingUp size={14} className="text-emerald-600" />
              Lợi nhuận dự kiến mỗi sản phẩm:
            </span>
            <span className="font-bold tabular-nums">
              +{(price - importPrice).toLocaleString('vi-VN')} VNĐ (
              {Math.round(((price - importPrice) / price) * 100)}%)
            </span>
          </div>
        ))}
    </div>
  );
}

