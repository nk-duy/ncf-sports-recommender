import { defaultMenu } from '@/modules/admin/danh-muc/data/defaultMenu';
import type {
  AdminProductItem,
  ColorOption,
  MenuCategoryOption,
  MenuProductTypeOption,
  MenuSportOption,
  ProductFormData,
  ProductVariantItem,
} from '../types';
import { syncVariantsMatrix } from './variantMatrixHelpers';

export const DEFAULT_BRANDS: string[] = [
  'Nike',
  'Adidas',
  'Puma',
  'Yonex',
  'Lining',
  'Mizuno',
  'Kamito',
  'Victor',
  'Asics',
  'Under Armour',
  'Decathlon',
];

export const DEFAULT_COLORS: ColorOption[] = [
  { name: 'Đen', hex: '#111827' },
  { name: 'Trắng', hex: '#FFFFFF' },
  { name: 'Đỏ', hex: '#EF4444' },
  { name: 'Xanh Dương', hex: '#2563EB' },
  { name: 'Xanh Navy', hex: '#1E3A8A' },
  { name: 'Xanh Lá', hex: '#10B981' },
  { name: 'Xám', hex: '#6B7280' },
  { name: 'Vàng', hex: '#F59E0B' },
  { name: 'Cam', hex: '#F97316' },
  { name: 'Hồng', hex: '#EC4899' },
  { name: 'Tím', hex: '#8B5CF6' },
];

export const DEFAULT_SHOE_SIZES: string[] = [
  '36',
  '37',
  '38',
  '39',
  '40',
  '41',
  '42',
  '43',
  '44',
  '45',
];

export const DEFAULT_CLOTHING_SIZES: string[] = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'];

export const TARGET_GENDER_OPTIONS: string[] = ['Nam', 'Nữ', 'Unisex', 'Trẻ em'];

export type SizeCategoryTab = 'shoe' | 'clothing' | 'spec';

export function resolveSizeCategoryTab(productType?: string): SizeCategoryTab {
  if (productType === 'Giày dép') return 'shoe';
  if (productType === 'Thiết bị') return 'spec';
  return 'clothing';
}

export function getSubCategoriesFor(
  menu: MenuSportOption[],
  sportType: string,
  productType: string
): string[] {
  const effectiveMenu = menu && menu.length > 0 ? menu : defaultMenu;
  const sportObj = effectiveMenu.find((s) => s.sport_type === sportType);
  const ptObj = sportObj?.product_types?.find(
    (pt: MenuProductTypeOption) => pt.product_type === productType
  );
  const raw = ptObj?.categories || [];
  return raw
    .map((item: string | MenuCategoryOption) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object' && item.category && !item.is_hidden) {
        return item.category;
      }
      return null;
    })
    .filter((cat): cat is string => Boolean(cat));
}

export function filterCompatibleSizes(
  sizes: string[],
  nextProductType: string,
  shoeSizes: string[],
  clothingSizes: string[]
): string[] {
  if (sizes.length === 0) return sizes;
  const shoeSet = new Set(shoeSizes);
  const clothingSet = new Set(clothingSizes);
  if (nextProductType === 'Giày dép') {
    return sizes.filter((s) => !clothingSet.has(s));
  }
  if (nextProductType === 'Quần áo') {
    return sizes.filter((s) => clothingSet.has(s));
  }
  if (nextProductType === 'Thiết bị') {
    return sizes.filter((s) => !shoeSet.has(s) && !clothingSet.has(s));
  }
  return sizes;
}

export function parseInitialGenders(editingProduct?: AdminProductItem | null): string[] {
  if (!editingProduct) return ['Unisex'];
  const rawGender = editingProduct.gender || 'Unisex';
  const parsed =
    typeof rawGender === 'string'
      ? rawGender
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : Array.isArray(rawGender)
        ? rawGender
        : ['Unisex'];
  return parsed.length > 0 ? parsed : ['Unisex'];
}

export function buildInitialProductFormData(
  editingProduct: AdminProductItem | null | undefined,
  menuSports: MenuSportOption[]
): ProductFormData {
  if (!editingProduct) {
    const randomSku = `KADY-${Math.floor(100000 + Math.random() * 900000)}`;
    const defaultSport = 'Đá bóng';
    const defaultPT = 'Quần áo';
    const defaultSubCats = getSubCategoriesFor(menuSports, defaultSport, defaultPT);

    return {
      product_id: randomSku,
      name: '',
      price: 0,
      import_price: 0,
      image_url: '',
      stock: 0,
      rating: 5.0,
      reviews_count: 0,
      brand: '',
      gender: 'Unisex',
      product_type: defaultPT,
      sport_type: defaultSport,
      category: defaultSubCats.length > 0 ? [defaultSubCats[0]] : [],
      sizes: [],
      colors: [],
      variants: [],
      description: '',
      images: [],
    };
  }

  const parsedGenders = parseInitialGenders(editingProduct);
  const initPrice = editingProduct.price || 0;
  const initImportPrice = editingProduct.import_price || 0;
  const initStock = editingProduct.stock !== undefined ? editingProduct.stock : 100;
  const initColors = Array.isArray(editingProduct.colors)
    ? editingProduct.colors
    : editingProduct.colors
      ? [editingProduct.colors]
      : [];
  const initSizes = Array.isArray(editingProduct.sizes)
    ? editingProduct.sizes
    : editingProduct.sizes
      ? [editingProduct.sizes]
      : [];
  const rawVariants = Array.isArray(editingProduct.variants) ? editingProduct.variants : [];
  const syncedVariants =
    initColors.length > 0 || initSizes.length > 0
      ? syncVariantsMatrix(initColors, initSizes, rawVariants, editingProduct.product_id, initStock)
      : rawVariants;

  const rawCategories = Array.isArray(editingProduct.category)
    ? editingProduct.category
    : editingProduct.category
      ? [editingProduct.category]
      : [];
  const initCategories =
    editingProduct.sub_category && !rawCategories.includes(editingProduct.sub_category)
      ? [editingProduct.sub_category, ...rawCategories]
      : rawCategories;

  return {
    product_id: editingProduct.product_id || '',
    name: editingProduct.name || '',
    price: initPrice,
    import_price: initImportPrice,
    image_url: editingProduct.image_url || '',
    stock:
      syncedVariants.length > 0
        ? syncedVariants.reduce((sum, v) => sum + (v.stock || 0), 0)
        : initStock,
    rating:
      editingProduct.rating !== undefined && editingProduct.rating > 0
        ? editingProduct.rating
        : 5.0,
    reviews_count: editingProduct.reviews_count !== undefined ? editingProduct.reviews_count : 0,
    brand: editingProduct.brand || '',
    gender: parsedGenders.join(', ') || 'Unisex',
    product_type: editingProduct.product_type || 'Quần áo',
    sport_type: editingProduct.sport_type || 'Đá bóng',
    category: initCategories,
    sizes: initSizes,
    colors: initColors,
    variants: syncedVariants,
    description: editingProduct.description || '',
    images:
      Array.isArray(editingProduct.images) && editingProduct.images.length > 0
        ? editingProduct.images
        : editingProduct.image_url
          ? [editingProduct.image_url]
          : [],
  };
}

export function distributeStockAcrossVariants(
  variants: ProductVariantItem[],
  newTotal: number
): ProductVariantItem[] {
  const count = variants.length;
  if (count === 0) return variants;
  const base = Math.floor(newTotal / count);
  let rem = newTotal % count;
  return variants.map((v) => {
    const extra = rem > 0 ? 1 : 0;
    if (rem > 0) rem -= 1;
    return { ...v, stock: base + extra };
  });
}

