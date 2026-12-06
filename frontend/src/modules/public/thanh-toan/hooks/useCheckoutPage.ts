'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { notifications } from '@mantine/notifications';
import { useHydrated } from '@/shared/hooks/useHydrated';
import { useCartStore, cartKey } from '@/shared/store/cartStore';
import { useCheckoutStore } from '@/shared/store/checkoutStore';
import { useAuthStore } from '@/shared/store/authStore';
import { calcEffectiveShippingFee, calcVoucherDiscount } from '@/shared/lib/cart';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { rememberGuestOrderToken } from '@/shared/lib/authHeader';
import { finishCheckoutAttempt, resumeCheckoutAttempt } from './checkoutAttempt';

interface OrderQuote {
  subtotal: number;
  shipping_fee: number;
  discount_amount: number;
  total_amount: number;
  item_prices: number[];
  voucher_code: string | null;
  voucher_warning: string | null;
}

type QuoteResult = { request: string; attempt: number } & ({ quote: OrderQuote } | { error: string });

interface PlacedOrder {
  order_id: string;
  total_amount: number;
  payment_method: string;
  payment_reference?: string | null;
  guest_token?: string | null;
}

function parseUserAddress(raw?: string): { province: string; ward: string; street: string } {
  if (!raw) return { province: '', ward: '', street: '' };
  const fullAddr = raw.trim();
  const parts = fullAddr.split(',').map((p) => p.trim());
  if (parts.length >= 3) {
    return {
      province: parts[parts.length - 1],
      ward: parts[parts.length - 2],
      street: parts.slice(0, parts.length - 2).join(', '),
    };
  }
  return { province: '', ward: '', street: fullAddr };
}

export function useCheckoutPage() {
  const router = useRouter();
  const mounted = useHydrated();
  const { items: cartItems, removeItems } = useCartStore();
  const {
    customer_name,
    customer_phone,
    payment_method,
    shipping_id,
    selectedKeys,
    setSelectedKeys,
    appliedVoucher,
    setAppliedVoucher,
    setField,
  } = useCheckoutStore();
  const { token, isAuthenticated, user } = useAuthStore();

  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const checkoutAttempt = useRef<{ body: string; key: string } | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<PlacedOrder | null>(null);
  const [quoteResult, setQuoteResult] = useState<QuoteResult | null>(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);

  const [provinceOverride, setSelectedProvince] = useState<string | null>(null);
  const [wardOverride, setSelectedWard] = useState<string | null>(null);
  const [streetOverride, setStreetAddress] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const parsedUserAddr = parseUserAddress(user?.address);
  const selectedProvince = provinceOverride ?? parsedUserAddr.province;
  const selectedWard = wardOverride ?? parsedUserAddr.ward;
  const streetAddress = streetOverride ?? parsedUserAddr.street;

  // Tự động điền họ tên & số điện thoại vào store nếu đã đăng nhập và form còn trống
  useEffect(() => {
    if (!user) return;
    if (!customer_name && user.full_name) {
      setField('customer_name', user.full_name);
    }
    if (!customer_phone && user.phone) {
      setField('customer_phone', user.phone);
    }
  }, [user, customer_name, customer_phone, setField]);

  const selectedCartItems = cartItems.filter((i) => selectedKeys.includes(cartKey(i)));
  const items = selectedCartItems.length > 0 ? selectedCartItems : cartItems;

  const estimatedSubtotal = items.reduce((sum, item) => sum + Math.round(item.price) * item.quantity, 0);
  const estimatedShipping = calcEffectiveShippingFee(estimatedSubtotal, shipping_id);
  const estimatedDiscount = calcVoucherDiscount(appliedVoucher, estimatedSubtotal, estimatedShipping);
  const orderItems = items.map(({ product_id, quantity, size, color }) => ({ product_id, quantity, size, color }));
  const quoteRequest = orderItems.length
    ? JSON.stringify({ items: orderItems, shipping_id, voucher_code: appliedVoucher?.code })
    : null;
  const activeResult = quoteResult?.request === quoteRequest && quoteResult.attempt === quoteAttempt
    ? quoteResult : null;
  const quote = activeResult && 'quote' in activeResult ? activeResult.quote : null;
  const quoteError = activeResult && 'error' in activeResult ? activeResult.error : null;

  useEffect(() => {
    if (!mounted || !quoteRequest) return;

    const controller = new AbortController();
    const { signal } = controller;
    const loadQuote = async () => {
      const key = { request: quoteRequest, attempt: quoteAttempt };
      try {
        const response = await fetch(`${resolveApiBaseUrl()}/orders/quote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: quoteRequest,
          signal,
        });
        if (!response.ok) {
          const result: { detail?: unknown } | null = await response.json().catch(() => null);
          if (!signal.aborted) {
            setQuoteResult({
              ...key,
              error: typeof result?.detail === 'string' ? result.detail : 'Chưa thể tính tổng tiền đơn hàng.',
            });
          }
          return;
        }
        const currentQuote: OrderQuote = await response.json();
        if (!signal.aborted) setQuoteResult({ ...key, quote: currentQuote });
      } catch {
        if (!signal.aborted) setQuoteResult({ ...key, error: 'Chưa thể kết nối để tính tổng tiền đơn hàng.' });
      }
    };
    void loadQuote();
    return () => controller.abort();
  }, [mounted, quoteRequest, quoteAttempt]);

  const total = quote?.subtotal ?? estimatedSubtotal;
  const shippingFee = quote?.shipping_fee ?? estimatedShipping;
  const discountAmount = quote?.discount_amount ?? estimatedDiscount;
  const finalTotal = quote?.total_amount ?? Math.max(0, total + shippingFee - discountAmount);

  const showReceipt = (order: PlacedOrder) => {
    router.push(`/thanh-toan/success?order_id=${encodeURIComponent(order.order_id)}`);
  };

  const submitOrder = async () => {
    if (submitting.current || paymentOrder || !quote || !quoteRequest) return;
    submitting.current = true;
    const purchasedKeys = items.map(cartKey);
    const fullAddress = `${streetAddress.trim()}, ${selectedWard}, ${selectedProvince}${
      note.trim() ? ` (Ghi chú: ${note.trim()})` : ''
    }`;

    setLoading(true);
    try {
      const orderData = {
        customer_name: customer_name.trim(),
        customer_phone: customer_phone.trim(),
        customer_address: fullAddress,
        payment_method,
        items: orderItems,
        shipping_id,
        voucher_code: quote.voucher_code,
      };
      const attemptBody = JSON.stringify(orderData);
      if (checkoutAttempt.current?.body !== attemptBody) {
        checkoutAttempt.current = { body: attemptBody, key: await resumeCheckoutAttempt(attemptBody) };
      }
      const { key } = checkoutAttempt.current;
      const res = await fetch(`${resolveApiBaseUrl()}/orders/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': key,
          ...(isAuthenticated && token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          ...orderData,
          expected_total: quote.total_amount,
        }),
      });

      if (res.ok) {
        const data: PlacedOrder = await res.json();
        if (data.guest_token) {
          rememberGuestOrderToken(data.order_id, data.guest_token);
        }
        finishCheckoutAttempt(key);
        checkoutAttempt.current = null;
        // Chỉ xóa những sản phẩm đã mua, giữ lại các sản phẩm còn lại trong giỏ
        removeItems(purchasedKeys);
        setSelectedKeys([]);
        setAppliedVoucher(null);
        if (data.payment_reference && data.total_amount > 0) {
          setPaymentOrder(data);
        } else {
          showReceipt(data);
        }
      } else {
        const error: { detail?: string | (OrderQuote & { message: string }) } | null = await res.json().catch(() => null);
        const detail = error?.detail;
        if (res.status === 409 && detail && typeof detail === 'object' && typeof detail.total_amount === 'number') {
          setQuoteResult((current) => {
            if (current?.request !== quoteRequest || current.attempt !== quoteAttempt) return current;
            return { request: quoteRequest, attempt: quoteAttempt, quote: detail };
          });
          notifications.show({ title: 'Tổng tiền đã cập nhật', message: detail.message, color: 'orange' });
          return;
        }
        notifications.show({
          title: 'Lỗi đặt hàng',
          message: typeof detail === 'string' ? detail : 'Đã có lỗi xảy ra khi tạo đơn hàng.',
          color: 'red',
        });
      }
    } catch {
      notifications.show({
        title: 'Lỗi kết nối',
        message: 'Không thể kết nối đến máy chủ.',
        color: 'red',
      });
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const handlePlaceOrderClick = () => {
    setHasAttemptedSubmit(true);

    if (items.length === 0) {
      notifications.show({
        title: 'Giỏ hàng trống',
        message: 'Không có sản phẩm nào để thanh toán!',
        color: 'red',
      });
      return;
    }

    if (
      !customer_name.trim() ||
      !customer_phone.trim() ||
      !selectedProvince ||
      !selectedWard ||
      !streetAddress.trim()
    ) {
      notifications.show({
        title: 'Thiếu thông tin nhận hàng',
        message: 'Vui lòng điền đầy đủ các thông tin bắt buộc bị tô đỏ!',
        color: 'red',
      });
      return;
    }

    void submitOrder();
  };

  return {
    mounted,
    items: quote ? items.map((item, index) => ({ ...item, price: quote.item_prices?.[index] ?? item.price })) : items,
    total,
    shippingFee,
    discountAmount,
    finalTotal,
    loading,
    quoteReady: quote !== null,
    quoteError,
    voucherWarning: quote?.voucher_warning ?? null,
    retryQuote: () => setQuoteAttempt((attempt) => attempt + 1),
    paymentOrder,
    finishPayment: () => { if (paymentOrder) showReceipt(paymentOrder); },
    hasAttemptedSubmit,
    selectedProvince,
    setSelectedProvince,
    selectedWard,
    setSelectedWard,
    streetAddress,
    setStreetAddress,
    note,
    setNote,
    handlePlaceOrderClick,
  };
}
