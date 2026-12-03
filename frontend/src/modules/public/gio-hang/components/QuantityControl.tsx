import { useState } from 'react';
import { notifications } from '@mantine/notifications';
import { useCartStore, type CartItem } from '@/shared/store/cartStore';

export function QuantityControl({
  item,
  disabled,
  onChange,
}: {
  item: CartItem;
  disabled: boolean;
  onChange: (q: number) => void;
  onRequestRemove?: () => void;
}) {
  const cartItems = useCartStore((s) => s.items);
  const otherSameProductQty = cartItems
    .filter((i) => i.product_id === item.product_id && !(i.size === item.size && i.color === item.color))
    .reduce((sum, i) => sum + i.quantity, 0);

  const totalStock = item.total_stock ?? item.stock ?? 100;
  const remainingTotalStock = Math.max(1, totalStock - otherSameProductQty);
  const max = Math.max(1, Math.min(item.stock || 100, remainingTotalStock));

  const [editingDraft, setEditingDraft] = useState<string | null>(null);
  const displayValue = editingDraft ?? String(item.quantity);

  const canDecrement = !disabled && item.quantity > 1;
  const canIncrement = !disabled && item.quantity < max;

  const commit = () => {
    if (editingDraft === null) return;
    const trimmed = editingDraft.trim();
    setEditingDraft(null);

    let n = parseInt(trimmed, 10);
    if (!trimmed || Number.isNaN(n) || n < 1) {
      if (item.quantity !== 1) onChange(1);
      return;
    }

    if (n > max) {
      notifications.show({
        title: 'Giới hạn tồn kho khả dụng',
        message: otherSameProductQty > 0
          ? `Phân loại này chỉ có thể chọn tối đa ${max} sản phẩm do tổng sản phẩm trong giỏ đã có ${otherSameProductQty} chiếc.`
          : `Phân loại này chỉ còn tối đa ${max} sản phẩm trong kho.`,
        color: 'orange',
      });
      n = max;
    }

    if (n !== item.quantity) onChange(n);
  };

  return (
    <div className={`flex items-center border border-gray-200 rounded-md overflow-hidden shrink-0 ${disabled ? 'opacity-50' : ''}`}>
      <button
        type="button"
        disabled={!canDecrement}
        onClick={() => {
          setEditingDraft(null);
          onChange(Math.max(1, item.quantity - 1));
        }}
        className="w-7 sm:w-8 h-7 sm:h-8 text-gray-600 hover:bg-gray-100 border-r border-gray-200 flex items-center justify-center text-base sm:text-lg disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent cursor-pointer transition-colors"
        aria-label="Giảm số lượng"
      >
        -
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        disabled={disabled}
        aria-label="Số lượng sản phẩm"
        className="w-9 sm:w-12 h-7 sm:h-8 text-center text-xs sm:text-sm font-medium tabular-nums focus:outline-none focus:bg-blue-50 disabled:bg-gray-50"
        value={displayValue}
        onChange={(e) => {
          const sanitized = e.target.value.replace(/[^0-9]/g, '');
          if (e.target.value !== sanitized) {
            e.target.value = sanitized;
          }
          setEditingDraft(sanitized);
        }}
        onBlur={commit}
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
      />
      <button
        type="button"
        disabled={!canIncrement}
        onClick={() => {
          setEditingDraft(null);
          onChange(Math.min(max, item.quantity + 1));
        }}
        className="w-7 sm:w-8 h-7 sm:h-8 text-gray-600 hover:bg-gray-100 border-l border-gray-200 flex items-center justify-center text-base sm:text-lg disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent cursor-pointer transition-colors"
        aria-label="Tăng số lượng"
      >
        +
      </button>
    </div>
  );
}
