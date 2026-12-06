'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { notifications } from '@mantine/notifications';
import { useLanguage } from '@/shared/context/LanguageContext';
import { useCartStore, cartKey } from '@/shared/store/cartStore';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { useCheckoutStore } from '@/shared/store/checkoutStore';
import { useWishlistStore } from '@/shared/store/wishlistStore';
import ProductHeaderMeta from './ProductHeaderMeta';
import ProductVariantSelector from './ProductVariantSelector';
import ProductActionCommitments from './ProductActionCommitments';
import {
  getAvailableSizes,
  getVariantSizeStock,
} from '../utils/productStockUtils';
import type { ProductDetail } from '../types';

interface ProductInfoSectionProps {
  product: ProductDetail;
  onOpenSizeGuide: () => void;
  setWishlistToast: (msg: string) => void;
  selectedSize?: string;
  onSelectSize?: (size: string) => void;
}

export default function ProductInfoSection({
  product,
  onOpenSizeGuide,
  setWishlistToast,
  selectedSize: externalSelectedSize,
  onSelectSize: externalOnSelectSize,
}: ProductInfoSectionProps) {
  const router = useRouter();
  const { t, translateColor, translateSize } = useLanguage();

  const [quantity, setQuantity] = useState(1);
  // Không chọn sẵn màu sắc và kích cỡ, để người dùng chủ động lựa chọn
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [internalSelectedSize, setInternalSelectedSize] = useState<string>('');

  const selectedSize = externalSelectedSize !== undefined ? externalSelectedSize : internalSelectedSize;
  const setSelectedSize = (size: string) => {
    if (externalOnSelectSize) {
      externalOnSelectSize(size);
    } else {
      setInternalSelectedSize(size);
    }
  };

  const [errorMsg, setErrorMsg] = useState('');
  const [added, setAdded] = useState(false);

  const { isWishlisted, toggleItem } = useWishlistStore();
  const addItem = useCartStore((state) => state.addItem);

  const availableSizes = useMemo(() => getAvailableSizes(product), [product]);
  const activeVariants = product.variants || [];
  const productStock = product.stock ?? 25;

  const getSizeStock = (size: string) => getVariantSizeStock(product, size, selectedColor);

  const handleColorSelect = (color: string) => {
    const nextColor = selectedColor === color ? '' : color;
    setSelectedColor(nextColor);
    setErrorMsg('');

    // Nếu kích cỡ đang chọn không còn hàng ở màu mới, bỏ chọn kích cỡ để người dùng tự chọn lại
    if (selectedSize && availableSizes.length > 0) {
      const isCurrentValid =
        availableSizes.includes(selectedSize) &&
        getVariantSizeStock(product, selectedSize, nextColor) > 0;
      if (!isCurrentValid) {
        setSelectedSize('');
      }
    }
  };

  const handleSizeSelect = (size: string) => {
    setSelectedSize(selectedSize === size ? '' : size);
    setErrorMsg('');
  };

  const trackInteraction = (type: string) => {
    const token = localStorage.getItem('kady_customer_token') || localStorage.getItem('token');
    if (token) {
      const apiUrl = resolveApiBaseUrl();
      fetch(`${apiUrl}/interactions/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          product_id: product.product_id,
          interaction_type: type,
        }),
      }).catch((err) => console.error('Tracking failed', err));
    }
  };

  const handleToggleWishlist = () => {
    const isAdded = toggleItem({
      product_id: product.product_id,
      name: product.name,
      price: product.price,
      image_url: product.image_url,
      category: product.category?.[0] || 'Thể Thao',
      discount_percent: product.discount_percent,
    });

    setWishlistToast(
      isAdded ? t('product.msg.wishlist_added') : t('product.msg.wishlist_removed')
    );
    setTimeout(() => setWishlistToast(''), 3000);
  };

  const hasColors = Boolean(product.colors && product.colors.length > 0);
  const hasSizes = availableSizes.length > 0;
  const isReady = (!hasSizes || selectedSize !== '') && (!hasColors || selectedColor !== '');

  const currentVariant = activeVariants.find(
    (v) =>
      (hasColors ? v.color === selectedColor : true) &&
      (hasSizes ? v.size === selectedSize : !v.size)
  );

  const effectiveStock =
    currentVariant !== undefined
      ? currentVariant.stock ?? 0
      : selectedSize
      ? getSizeStock(selectedSize)
      : productStock;

  const inStock = effectiveStock > 0;
  const safeQuantity = effectiveStock > 0 ? Math.min(Math.max(1, quantity), effectiveStock) : 1;
  const isWishlistedProduct = isWishlisted(product.product_id);

  const validateSelection = (): boolean => {
    if (hasColors && !selectedColor) {
      setErrorMsg(t('product.err.select_color'));
      notifications.show({
        title: t('product.err.select_color_title'),
        message: t('product.err.select_color_msg'),
        color: 'orange',
      });
      return false;
    }
    if (availableSizes.length > 0 && !selectedSize) {
      setErrorMsg(t('product.err.select_size'));
      notifications.show({
        title: t('product.err.select_size_title'),
        message: t('product.err.select_size_msg'),
        color: 'orange',
      });
      return false;
    }
    if (effectiveStock <= 0) {
      setErrorMsg(t('product.err.out_of_stock'));
      notifications.show({
        title: t('product.err.out_of_stock_title'),
        message: t('product.err.out_of_stock_msg'),
        color: 'red',
      });
      return false;
    }

    // Kiểm tra giới hạn tồn kho biến thể và tổng kho sản phẩm kết hợp giỏ hàng hiện tại
    const cartItems = useCartStore.getState().items;
    const sameVariantInCart = cartItems.find(
      (i) => i.product_id === product.product_id && i.size === selectedSize && i.color === selectedColor
    )?.quantity || 0;
    const totalSameProductInCart = cartItems
      .filter((i) => i.product_id === product.product_id)
      .reduce((sum, i) => sum + i.quantity, 0);

    if (sameVariantInCart + safeQuantity > effectiveStock) {
      const remainingVariant = Math.max(0, effectiveStock - sameVariantInCart);
      const displayVariant = [
        selectedSize ? translateSize(selectedSize) : '',
        selectedColor ? translateColor(selectedColor) : '',
      ]
        .filter(Boolean)
        .join(' · ');
      setErrorMsg(
        remainingVariant > 0
          ? t('product.err.variant_stock_more')
              .replace('{rem}', String(remainingVariant))
              .replace('{inCart}', String(sameVariantInCart))
          : t('product.err.variant_stock_max')
              .replace('{inCart}', String(sameVariantInCart))
              .replace('{stock}', String(effectiveStock))
      );
      notifications.show({
        title: t('product.err.variant_stock_title'),
        message: t('product.err.variant_stock_toast')
          .replace('{variant}', displayVariant)
          .replace('{stock}', String(effectiveStock))
          .replace('{inCart}', String(sameVariantInCart)),
        color: 'orange',
      });
      return false;
    }

    if (totalSameProductInCart + safeQuantity > productStock) {
      const remainingTotal = Math.max(0, productStock - totalSameProductInCart);
      setErrorMsg(
        remainingTotal > 0
          ? t('product.err.total_stock_more')
              .replace('{rem}', String(remainingTotal))
              .replace('{inCart}', String(totalSameProductInCart))
          : t('product.err.total_stock_max').replace('{stock}', String(productStock))
      );
      notifications.show({
        title: t('product.err.total_stock_title'),
        message: t('product.err.total_stock_toast')
          .replace('{stock}', String(productStock))
          .replace('{inCart}', String(totalSameProductInCart)),
        color: 'orange',
      });
      return false;
    }

    setErrorMsg('');
    return true;
  };

  const buildCartPayload = (): Parameters<typeof addItem>[0] => ({
    product_id: product.product_id,
    name: product.name,
    price: product.discount_percent ? product.price * (1 - product.discount_percent / 100) : product.price,
    image_url: product.image_url,
    quantity: safeQuantity,
    size: selectedSize,
    color: selectedColor,
    stock: effectiveStock,
    total_stock: productStock,
  });

  const handleAddToCart = () => {
    if (!validateSelection()) return;
    trackInteraction('add_to_cart');
    addItem(buildCartPayload());
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = () => {
    if (!validateSelection()) return;
    trackInteraction('add_to_cart');
    addItem(buildCartPayload());
    useCheckoutStore.getState().setSelectedKeys([
      cartKey({ product_id: product.product_id, size: selectedSize, color: selectedColor }),
    ]);
    router.push('/thanh-toan');
  };

  return (
    <div className="w-full flex flex-col justify-start space-y-3.5">
      <ProductHeaderMeta
        product={product}
        inStock={inStock}
        isWishlistedProduct={isWishlistedProduct}
        onToggleWishlist={handleToggleWishlist}
      />

      <ProductVariantSelector
        colors={product.colors}
        selectedColor={selectedColor}
        onSelectColor={handleColorSelect}
        availableSizes={availableSizes}
        selectedSize={selectedSize}
        onSelectSize={handleSizeSelect}
        onOpenSizeGuide={onOpenSizeGuide}
        getSizeStock={getSizeStock}
        hasVariants={activeVariants.length > 0}
        quantity={safeQuantity}
        effectiveStock={effectiveStock}
        onChangeQuantity={(nextQty) => {
          setQuantity(nextQty);
          setErrorMsg('');
        }}
        onDecrementQuantity={() => {
          setQuantity(Math.max(1, safeQuantity - 1));
          setErrorMsg('');
        }}
        onIncrementQuantity={() => {
          if (safeQuantity < effectiveStock) {
            setQuantity(safeQuantity + 1);
            setErrorMsg('');
          } else {
            setErrorMsg(t('product.err.increment_max').replace('{stock}', String(effectiveStock)));
          }
        }}
        errorMsg={errorMsg}
      />

      <ProductActionCommitments
        isReady={isReady}
        inStock={inStock}
        added={added}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />
    </div>
  );
}
