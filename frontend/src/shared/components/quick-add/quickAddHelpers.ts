import type { QuickAddProduct } from '../QuickAddToCartModal';

export const SPORTS_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&q=80';
export const STANDARD_SIZE = 'Tiêu chuẩn';
export const NO_COLOR = 'Không phân màu';

export function computeAvailableSizes(product: QuickAddProduct | null): string[] {
  if (!product) return [];
  if (product.variants?.length) {
    const sizes = product.variants.filter((variant) => (variant.stock ?? 0) > 0).map((variant) => variant.size?.trim());
    return sizes.some(Boolean) ? [...new Set(sizes.map((size) => size || STANDARD_SIZE))] : [];
  }
  if (product.variants) return product.sizes ?? [];
  if (product.sizes && product.sizes.length > 0) return product.sizes;
  const cat = product.category || [];
  const nameLower = (product.name || '').toLowerCase();
  if (
    cat.includes('Clothing') ||
    nameLower.includes('áo') ||
    nameLower.includes('quần') ||
    product.product_type === 'Quần áo'
  ) {
    return ['S', 'M', 'L', 'XL', 'XXL'];
  }
  if (
    cat.includes('Shoes') ||
    nameLower.includes('giày') ||
    product.product_type === 'Giày dép'
  ) {
    return ['39', '40', '41', '42', '43'];
  }
  return ['Tiêu chuẩn', 'Freesize'];
}

export function computeAvailableColors(product: QuickAddProduct | null): string[] {
  if (!product) return [];
  if (product.variants?.length) {
    const colors = product.variants.filter((variant) => (variant.stock ?? 0) > 0).map((variant) => variant.color?.trim());
    return colors.some(Boolean) ? [...new Set(colors.map((color) => color || NO_COLOR))] : [];
  }
  if (product.colors && product.colors.length > 0) return product.colors;
  return [];
}

export function findSelectedVariant(product: QuickAddProduct, size: string, color: string) {
  const sizeKey = (value?: string | null) => {
    const trimmed = (value || '').trim().toLowerCase();
    return trimmed === STANDARD_SIZE.toLowerCase() ? '' : trimmed;
  };
  const colorKey = (value?: string | null) => {
    const trimmed = (value || '').trim().toLowerCase();
    return trimmed === NO_COLOR.toLowerCase() ? '' : trimmed;
  };
  const matches = product.variants?.filter((variant) =>
    sizeKey(variant.size) === sizeKey(size) && colorKey(variant.color) === colorKey(color)
  );
  return matches?.length === 1 ? matches[0] : undefined;
}

export function resolvePreferredSize(
  availableSizes: string[],
  preferredSize?: string
): string {
  if (preferredSize && availableSizes.length > 0) {
    const target = preferredSize.trim().toUpperCase();
    const candidateAliases = [target];
    if (target === 'XXL') candidateAliases.push('2XL');
    if (target === '2XL') candidateAliases.push('XXL');
    if (/^\d+(\.\d+)?$/.test(target)) {
      candidateAliases.push(`EU ${target}`);
    }

    for (const alias of candidateAliases) {
      const matched = availableSizes.find((s) => s.trim().toUpperCase() === alias);
      if (matched) return matched;
    }
  }
  return availableSizes.length === 1 ? availableSizes[0] : '';
}
