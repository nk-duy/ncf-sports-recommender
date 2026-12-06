import type { ProductDetail } from '../types';

export interface BreadcrumbNode {
  label: string;
  href?: string;
}

export interface BreadcrumbI18nOptions {
  homeLabel?: string;
  productsLabel?: string;
  translateSport?: (val: string) => string;
  translateProductType?: (val: string) => string;
  translateCategory?: (val: string) => string;
}

/**
 * Xây dựng breadcrumbs chuẩn cấp độ từ tổng quan đến chi tiết:
 * Trang chủ > [Nhóm/Môn thể thao] > [Loại sản phẩm] > [Danh mục chi tiết] > Tên sản phẩm
 */
export function buildProductBreadcrumbs(
  product: ProductDetail,
  i18n?: BreadcrumbI18nOptions
): BreadcrumbNode[] {
  const trSport = i18n?.translateSport ?? ((s: string) => s);
  const trType = i18n?.translateProductType ?? ((s: string) => s);
  const trCat = i18n?.translateCategory ?? ((s: string) => s);

  const items: BreadcrumbNode[] = [{ label: i18n?.homeLabel ?? 'Trang chủ', href: '/' }];

  if (product.sport_type) {
    items.push({
      label: trSport(product.sport_type),
      href: `/san-pham?sport_type=${encodeURIComponent(product.sport_type)}`,
    });
  }

  if (product.product_type) {
    const href = product.sport_type
      ? `/san-pham?sport_type=${encodeURIComponent(product.sport_type)}&product_type=${encodeURIComponent(product.product_type)}`
      : `/san-pham?product_type=${encodeURIComponent(product.product_type)}`;
    items.push({
      label: trType(product.product_type),
      href,
    });
  }

  const subCat =
    product.sub_category ||
    (product.category && product.category.find((c) => c !== product.sport_type && c !== product.product_type));
  if (subCat && subCat !== product.sport_type && subCat !== product.product_type) {
    items.push({
      label: trCat(subCat),
      href: `/san-pham?category=${encodeURIComponent(subCat)}`,
    });
  }

  // Nếu không có sport_type/product_type thì dùng fallback category
  if (items.length === 1) {
    if (product.category && product.category.length > 0) {
      product.category.forEach((c) => {
        items.push({ label: trCat(c), href: `/san-pham?category=${encodeURIComponent(c)}` });
      });
    } else {
      items.push({ label: i18n?.productsLabel ?? 'Sản phẩm', href: '/san-pham' });
    }
  }

  items.push({ label: product.name });
  return items;
}
