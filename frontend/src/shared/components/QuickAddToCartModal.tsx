'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { X, ShoppingBag, Check, ArrowRight } from 'lucide-react';
import { notifications } from '@mantine/notifications';
import { useCartStore } from '@/shared/store/cartStore';
import {
  NO_COLOR,
  SPORTS_FALLBACK_IMAGE,
  STANDARD_SIZE,
  computeAvailableColors,
  computeAvailableSizes,
  findSelectedVariant,
  resolvePreferredSize,
} from './quick-add/quickAddHelpers';
import QuickAddVariantSelector from './quick-add/QuickAddVariantSelector';

export interface QuickAddProduct {
  product_id: string;
  name: string;
  price: number;
  original_price?: number;
  discount_percent?: number;
  image_url: string;
  sizes?: string[];
  colors?: string[];
  stock?: number;
  category?: string[];
  product_type?: string;
  sport_type?: string;
  preferred_size?: string;
  preferred_color?: string;
  variants?: Array<{ size?: string | null; color?: string | null; stock?: number; sku?: string | null; price?: number | null }>;
}

interface QuickAddToCartModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: QuickAddProduct | null;
}

function QuickAddModalDialog({
  product,
  onClose,
}: {
  product: QuickAddProduct;
  onClose: () => void;
}) {
  const addItem = useCartStore((s) => s.addItem);
  const cartItems = useCartStore((s) => s.items);

  const availableSizes = useMemo(() => computeAvailableSizes(product), [product]);
  const availableColors = useMemo(() => computeAvailableColors(product), [product]);

  const [selectedSize, setSelectedSize] = useState<string>(() =>
    resolvePreferredSize(availableSizes, product.preferred_size)
  );
  const [selectedColor, setSelectedColor] = useState<string>(() =>
    availableColors.find((color) => color === (product.preferred_color || NO_COLOR)) ||
    (availableColors.length === 1 ? availableColors[0] : '')
  );
  const [quantity, setQuantity] = useState<number>(1);

  const discount = product.discount_percent || 0;
  const finalSize = selectedSize || STANDARD_SIZE;
  const finalColor = selectedColor === NO_COLOR ? '' : selectedColor;
  const variant = findSelectedVariant(product, finalSize, finalColor);
  const totalStock = product.stock ?? 100;
  const variantStock = product.variants?.length ? Math.min(totalStock, variant?.stock ?? 0) : totalStock;
  const stockKey = (value?: string) => (value ?? '').trim().toLowerCase();
  const sameProduct = cartItems.filter((item) => item.product_id === product.product_id);
  const cartQuantity = sameProduct.reduce((sum, item) => sum + item.quantity, 0);
  const sameVariantQuantity = sameProduct.find((item) =>
    stockKey(item.size) === stockKey(finalSize) && stockKey(item.color) === stockKey(finalColor)
  )?.quantity ?? 0;
  const availableStock = Math.max(0, Math.min(variantStock - sameVariantQuantity, totalStock - cartQuantity));
  const readyToCheckStock = (availableSizes.length < 2 || Boolean(selectedSize)) &&
    (availableColors.length < 2 || Boolean(selectedColor));
  const basePrice = variant?.price ?? product.price;
  const salePrice = Math.round(basePrice * (100 - discount) / 100);
  const totalPrice = salePrice * quantity;

  const handleConfirmAdd = () => {
    if (availableSizes.length > 1 && !selectedSize) {
      notifications.show({
        title: 'Chưa chọn kích cỡ!',
        message: 'Vui lòng chọn kích cỡ / size trước khi thêm vào giỏ.',
        color: 'red',
        autoClose: 2500,
      });
      return;
    }

    if (availableColors.length > 1 && !selectedColor) {
      notifications.show({
        title: 'Chưa chọn màu sắc!',
        message: 'Vui lòng chọn màu sắc bạn mong muốn.',
        color: 'red',
        autoClose: 2500,
      });
      return;
    }

    if (quantity > availableStock) {
      notifications.show({ title: 'Phân loại không đủ hàng', message: 'Vui lòng đổi size, màu hoặc số lượng.', color: 'red' });
      return;
    }

    addItem({
      product_id: product.product_id,
      name: product.name,
      price: salePrice,
      original_price: discount > 0 ? basePrice : undefined,
      image_url: product.image_url,
      quantity,
      size: finalSize,
      color: finalColor,
      stock: variantStock,
      total_stock: totalStock,
    });

    notifications.show({
      title: 'Đã thêm vào giỏ hàng!',
      message: `${product.name} (Size: ${finalSize}${finalColor ? ` · Màu: ${finalColor}` : ''})`,
      color: 'teal',
      icon: <Check size={16} />,
      autoClose: 2500,
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="fixed inset-0" onClick={onClose} />

      <div
        className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 overflow-hidden z-10 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Đóng"
        >
          <X size={18} />
        </button>

        {/* Modal Header & Product Info */}
        <div className="flex gap-4 items-start pr-6">
          <div className="w-20 h-20 rounded-2xl bg-slate-50 border border-slate-100 p-1 shrink-0 overflow-hidden">
            <img
              src={product.image_url || SPORTS_FALLBACK_IMAGE}
              alt={product.name}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = SPORTS_FALLBACK_IMAGE;
              }}
              className="w-full h-full object-contain"
            />
          </div>

          <div className="flex-1 min-w-0">
            <span className="text-[11px] font-bold text-blue-600 uppercase tracking-wider block">
              {product.sport_type || (product.category && product.category[0]) || 'Thể Thao'}
            </span>
            <h3 className="font-bold text-slate-900 text-sm line-clamp-2 leading-snug mt-0.5">
              {product.name}
            </h3>
            <div className="flex items-baseline gap-2 mt-1.5">
              <span className="text-base font-black text-red-600">
                {salePrice.toLocaleString('vi-VN')}đ
              </span>
              {discount > 0 && (
                <span className="text-xs text-slate-400 line-through">
                  {basePrice.toLocaleString('vi-VN')}đ
                </span>
              )}
            </div>
          </div>
        </div>

        <QuickAddVariantSelector
          availableColors={availableColors}
          selectedColor={selectedColor}
          onSelectColor={(color) => { setSelectedColor(color); setQuantity(1); }}
          availableSizes={availableSizes}
          selectedSize={selectedSize}
          onSelectSize={(size) => { setSelectedSize(size); setQuantity(1); }}
          quantity={quantity}
          onDecreaseQty={() => setQuantity((q) => Math.max(1, q - 1))}
          onIncreaseQty={() => setQuantity((q) => q < availableStock ? q + 1 : q)}
        />

        {/* Modal Footer */}
        <div className="border-t border-slate-100 pt-4 space-y-3">
          {readyToCheckStock && availableStock === 0 && (
            <p role="status" className="text-xs font-semibold text-red-600">
              {variantStock > 0 ? 'Giỏ hàng đã đạt số lượng còn lại.' : 'Phân loại này hiện không còn hàng.'}
            </p>
          )}
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Tổng tiền tạm tính:</span>
            <span className="text-lg font-black text-slate-900">
              {totalPrice.toLocaleString('vi-VN')}đ
            </span>
          </div>

          <button
            type="button"
            onClick={handleConfirmAdd}
            className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-500/25 cursor-pointer"
          >
            <ShoppingBag size={16} />
            <span>Xác nhận thêm vào giỏ hàng</span>
          </button>

          <div className="text-center">
            <Link
              href={`/san-pham/${product.product_id}`}
              onClick={onClose}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-blue-600 transition-colors"
            >
              <span>Xem trang thông tin chi tiết sản phẩm</span>
              <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuickAddToCartModal({
  isOpen,
  onClose,
  product,
}: QuickAddToCartModalProps) {
  if (!isOpen || !product) return null;

  return (
    <QuickAddModalDialog
      key={`${product.product_id}-${product.preferred_size || ''}-${product.preferred_color || ''}`}
      product={product}
      onClose={onClose}
    />
  );
}
