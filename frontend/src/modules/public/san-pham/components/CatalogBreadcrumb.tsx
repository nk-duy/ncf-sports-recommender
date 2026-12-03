'use client';

import Breadcrumb from '@/shared/components/Breadcrumb';
import { useLanguage } from '@/shared/context/LanguageContext';
import { translateCommaList } from '@/shared/lib/catalogI18n';

interface CatalogBreadcrumbProps {
  sportType?: string;
  productType?: string;
  search?: string;
  category?: string;
}

export default function CatalogBreadcrumb({
  sportType,
  productType,
  search,
  category,
}: CatalogBreadcrumbProps) {
  const { t, translateSport, translateProductType, translateCategory } = useLanguage();

  const mappedSport = sportType ? translateCommaList(sportType, translateSport) : '';
  const mappedProductType = productType
    ? translateCommaList(productType, translateProductType)
    : '';
  const mappedCategory = category ? translateCommaList(category, translateCategory) : '';

  let currentLabel = t('catalog.all_products', 'Tất cả sản phẩm');
  if (search) {
    currentLabel = `${t('catalog.search_prefix', 'Tìm kiếm')}: ${search}`;
  } else if (sportType && productType) {
    currentLabel = `${mappedProductType} - ${mappedSport}`;
  } else if (sportType) {
    currentLabel = `${t('catalog.sports_gear', 'Đồ Thể Thao')}: ${mappedSport}`;
  } else if (productType && category) {
    currentLabel = mappedCategory;
  } else if (productType) {
    currentLabel = mappedProductType;
  } else if (category) {
    currentLabel = mappedCategory;
  }

  const breadcrumbItems = [
    { label: t('catalog.home', 'Trang chủ'), href: '/' },
    { label: t('catalog.shop', 'Cửa hàng'), href: '/san-pham' },
    { label: currentLabel },
  ];

  return <Breadcrumb items={breadcrumbItems} />;
}

