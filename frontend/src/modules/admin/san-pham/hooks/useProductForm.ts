'use client';

import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { getAuthHeaders } from '@/shared/lib/authHeader';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { defaultMenu } from '@/modules/admin/danh-muc/data/defaultMenu';
import type {
  AdminProductItem,
  ColorOption,
  MenuSportOption,
  ProductFormData,
  ProductVariantItem,
} from '../types';
import { syncVariantsMatrix } from '../utils/variantMatrixHelpers';
import {
  DEFAULT_BRANDS,
  DEFAULT_CLOTHING_SIZES,
  DEFAULT_COLORS,
  DEFAULT_SHOE_SIZES,
  buildInitialProductFormData,
  distributeStockAcrossVariants,
  filterCompatibleSizes,
  getSubCategoriesFor,
  parseInitialGenders,
  resolveSizeCategoryTab,
  type SizeCategoryTab,
} from '../utils/productFormHelpers';

interface AttributesApiResponse {
  brands?: string[];
  colors?: ColorOption[];
  shoe_sizes?: string[];
  clothing_sizes?: string[];
  sport_specs?: string[];
}

interface ApiErrorResponse {
  detail?: string;
}

interface UseProductFormParams {
  editingProduct?: AdminProductItem | null;
  onSuccess: (savedProduct?: AdminProductItem) => void;
}

function readLocalJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function useProductForm({ editingProduct, onSuccess }: UseProductFormParams) {
  const [menuSports, setMenuSports] = useState<MenuSportOption[]>(defaultMenu);
  const [formData, setFormData] = useState<ProductFormData>(() =>
    buildInitialProductFormData(editingProduct, defaultMenu)
  );
  const [initialInventory] = useState(() => ({
    stock: formData.stock,
    variants: JSON.stringify(formData.variants),
    version: editingProduct?.inventory_version ?? 0,
  }));
  const [selectedGenders, setSelectedGenders] = useState<string[]>(() =>
    parseInitialGenders(editingProduct)
  );
  const [hasManualVariantEdit, setHasManualVariantEdit] = useState<boolean>(() =>
    Boolean(editingProduct && Array.isArray(editingProduct.variants) && editingProduct.variants.length > 0)
  );
  const [availableBrands, setAvailableBrands] = useState<string[]>(DEFAULT_BRANDS);
  const [availableColors, setAvailableColors] = useState<ColorOption[]>(DEFAULT_COLORS);
  const [availableShoeSizes, setAvailableShoeSizes] = useState<string[]>(DEFAULT_SHOE_SIZES);
  const [availableClothingSizes, setAvailableClothingSizes] =
    useState<string[]>(DEFAULT_CLOTHING_SIZES);
  const [availableSportSpecs, setAvailableSportSpecs] = useState<string[]>([]);
  const [activeSizeCategory, setActiveSizeCategory] = useState<SizeCategoryTab>(() =>
    resolveSizeCategoryTab(editingProduct?.product_type)
  );
  const [loading, setLoading] = useState<boolean>(false);

  const fetchMenuData = useCallback(async () => {
    try {
      const res = await fetch(`${resolveApiBaseUrl()}/menu`);
      if (res.ok) {
        const data: unknown = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setMenuSports(data as MenuSportOption[]);
          return;
        }
      }
    } catch {
      console.warn('Could not fetch menu from API');
    }

    const savedMenu = readLocalJson<MenuSportOption[]>('admin_mega_menu');
    if (Array.isArray(savedMenu) && savedMenu.length > 0) {
      setMenuSports(savedMenu);
      return;
    }
    setMenuSports(defaultMenu);
  }, []);

  const fetchAttributes = useCallback(async () => {
    try {
      const res = await fetch(`${resolveApiBaseUrl()}/attributes`);
      if (res.ok) {
        const data: AttributesApiResponse = await res.json();
        setAvailableBrands(data.brands || DEFAULT_BRANDS);
        setAvailableColors(data.colors || DEFAULT_COLORS);
        setAvailableShoeSizes(data.shoe_sizes || DEFAULT_SHOE_SIZES);
        setAvailableClothingSizes(data.clothing_sizes || DEFAULT_CLOTHING_SIZES);
        setAvailableSportSpecs(data.sport_specs || []);
        return;
      }
    } catch {
      console.warn('Could not fetch attributes from API, reading from LocalStorage');
    }

    const savedBrands = readLocalJson<string[]>('admin_brands');
    if (savedBrands) setAvailableBrands(savedBrands);
    const savedDetailedColors = readLocalJson<ColorOption[]>('admin_colors_detailed');
    if (savedDetailedColors) setAvailableColors(savedDetailedColors);
    const savedShoes = readLocalJson<string[]>('admin_shoe_sizes');
    if (savedShoes) setAvailableShoeSizes(savedShoes);
    const savedClothes = readLocalJson<string[]>('admin_clothing_sizes');
    if (savedClothes) setAvailableClothingSizes(savedClothes);
    const savedSpecs = readLocalJson<string[]>('admin_sport_specs');
    if (savedSpecs) setAvailableSportSpecs(savedSpecs);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchAttributes();
      void fetchMenuData();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchAttributes, fetchMenuData]);

  const updateField = useCallback(
    <K extends keyof ProductFormData>(field: K, value: ProductFormData[K]) => {
      setFormData((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const toggleColor = useCallback(
    (colorName: string) => {
      setFormData((prev) => {
        const nextColors = prev.colors.includes(colorName)
          ? prev.colors.filter((c) => c !== colorName)
          : [...prev.colors, colorName];
        const nextVariants = syncVariantsMatrix(
          nextColors,
          prev.sizes,
          prev.variants,
          prev.product_id,
          prev.stock,
          !hasManualVariantEdit
        );
        const totalStock = nextVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
        return {
          ...prev,
          colors: nextColors,
          variants: nextVariants,
          stock: nextVariants.length > 0 ? totalStock : prev.stock,
        };
      });
    },
    [hasManualVariantEdit]
  );

  const toggleSize = useCallback(
    (size: string) => {
      setFormData((prev) => {
        const nextSizes = prev.sizes.includes(size)
          ? prev.sizes.filter((s) => s !== size)
          : [...prev.sizes, size];
        const nextVariants = syncVariantsMatrix(
          prev.colors,
          nextSizes,
          prev.variants,
          prev.product_id,
          prev.stock,
          !hasManualVariantEdit
        );
        const totalStock = nextVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
        return {
          ...prev,
          sizes: nextSizes,
          variants: nextVariants,
          stock: nextVariants.length > 0 ? totalStock : prev.stock,
        };
      });
    },
    [hasManualVariantEdit]
  );

  const toggleGender = useCallback((gender: string) => {
    setSelectedGenders((prev) => {
      let next: string[];
      if (prev.includes(gender)) {
        next = prev.filter((item) => item !== gender);
        if (next.length === 0) next = ['Unisex'];
      } else {
        next = [...prev, gender];
      }
      setFormData((f) => ({ ...f, gender: next.join(', ') }));
      return next;
    });
  }, []);

  const handleStockChange = useCallback((newTotal: number) => {
    const safeTotal = Math.max(0, newTotal);
    setHasManualVariantEdit(false);
    setFormData((prev) => {
      if (prev.variants.length > 0) {
        return {
          ...prev,
          stock: safeTotal,
          variants: distributeStockAcrossVariants(prev.variants, safeTotal),
        };
      }
      return { ...prev, stock: safeTotal };
    });
  }, []);

  const handleChangeSport = useCallback(
    (sport: string, firstPT: string) => {
      const subCats = getSubCategoriesFor(menuSports, sport, firstPT);
      setFormData((prev) => {
        const nextSizes = filterCompatibleSizes(
          prev.sizes,
          firstPT,
          availableShoeSizes,
          availableClothingSizes
        );
        const nextVariants = syncVariantsMatrix(
          prev.colors,
          nextSizes,
          prev.variants,
          prev.product_id,
          prev.stock,
          !hasManualVariantEdit
        );
        const totalStock = nextVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
        return {
          ...prev,
          sport_type: sport,
          product_type: firstPT,
          category: subCats.length > 0 ? [subCats[0]] : [],
          sizes: nextSizes,
          variants: nextVariants,
          stock: nextVariants.length > 0 ? totalStock : prev.stock,
        };
      });
      setActiveSizeCategory(resolveSizeCategoryTab(firstPT));
    },
    [menuSports, availableShoeSizes, availableClothingSizes, hasManualVariantEdit]
  );

  const handleChangeProductType = useCallback(
    (pt: string) => {
      setFormData((prev) => {
        const subCats = getSubCategoriesFor(menuSports, prev.sport_type, pt);
        const nextSizes = filterCompatibleSizes(
          prev.sizes,
          pt,
          availableShoeSizes,
          availableClothingSizes
        );
        const nextVariants = syncVariantsMatrix(
          prev.colors,
          nextSizes,
          prev.variants,
          prev.product_id,
          prev.stock,
          !hasManualVariantEdit
        );
        const totalStock = nextVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
        return {
          ...prev,
          product_type: pt,
          category: subCats.length > 0 ? [subCats[0]] : [],
          sizes: nextSizes,
          variants: nextVariants,
          stock: nextVariants.length > 0 ? totalStock : prev.stock,
        };
      });
      setActiveSizeCategory(resolveSizeCategoryTab(pt));
    },
    [menuSports, availableShoeSizes, availableClothingSizes, hasManualVariantEdit]
  );

  const handleToggleCategory = useCallback((cat: string) => {
    setFormData((prev) => ({
      ...prev,
      category: prev.category.includes(cat)
        ? prev.category.filter((c) => c !== cat)
        : [...prev.category, cat],
    }));
  }, []);

  const handleChangeVariants = useCallback((newVariants: ProductVariantItem[]) => {
    setHasManualVariantEdit(true);
    const totalStock = newVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
    setFormData((prev) => ({
      ...prev,
      variants: newVariants,
      stock: newVariants.length > 0 ? totalStock : prev.stock,
    }));
  }, []);

  const handleChangeImages = useCallback((imgs: string[], primaryUrl: string) => {
    setFormData((prev) => ({ ...prev, images: imgs, image_url: primaryUrl }));
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      const trimmedName = formData.name.trim();
      if (!trimmedName) {
        notifications.show({
          title: 'Thiếu thông tin',
          message: 'Vui lòng nhập tên sản phẩm!',
          color: 'orange',
        });
        return;
      }

      if (!formData.price || formData.price <= 0) {
        notifications.show({
          title: 'Giá bán chưa hợp lệ',
          message: 'Vui lòng nhập giá bán sản phẩm lớn hơn 0 VNĐ!',
          color: 'orange',
        });
        return;
      }

      const primaryImage = (
        formData.image_url && formData.images.includes(formData.image_url)
          ? formData.image_url
          : formData.images[0] || formData.image_url || ''
      ).trim();

      if (!primaryImage) {
        notifications.show({
          title: 'Thiếu hình ảnh',
          message: 'Vui lòng tải lên hoặc dán link URL ít nhất 1 hình ảnh sản phẩm!',
          color: 'orange',
        });
        return;
      }

      setLoading(true);

      try {
        const apiUrl = resolveApiBaseUrl();
        const url = editingProduct
          ? `${apiUrl}/products/${editingProduct.product_id}`
          : `${apiUrl}/products`;
        const method = editingProduct ? 'PUT' : 'POST';

        const finalGender =
          selectedGenders.length > 0 ? selectedGenders.join(', ') : formData.gender || 'Unisex';
        const finalBrand =
          formData.brand && formData.brand.trim() !== '' ? formData.brand.trim() : null;
        const defaultSubCats = getSubCategoriesFor(
          menuSports,
          formData.sport_type,
          formData.product_type
        );
        const finalCategories =
          formData.category.length > 0
            ? formData.category
            : defaultSubCats.length > 0
              ? [defaultSubCats[0]]
              : [];
        const finalImages =
          formData.images.length > 0
            ? [primaryImage, ...formData.images.filter((u) => u !== primaryImage)]
            : [primaryImage];

        const { stock, variants, ...productFields } = formData;
        const inventoryChanged = !editingProduct || stock !== initialInventory.stock
          || JSON.stringify(variants) !== initialInventory.variants;
        const payload = {
          ...productFields,
          ...(inventoryChanged && {
            stock,
            variants,
            expected_inventory_version: editingProduct ? initialInventory.version : undefined,
          }),
          product_id: formData.product_id.trim(),
          name: trimmedName,
          brand: finalBrand,
          gender: finalGender,
          category: finalCategories,
          sub_category: finalCategories[0] || null,
          image_url: primaryImage,
          images: finalImages,
        };

        const res = await fetch(url, {
          method,
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(payload),
        });

        if (res.ok) {
          const savedProduct: AdminProductItem | undefined = await res
            .json()
            .catch(() => undefined);
          notifications.show({
            title: 'Thành công',
            message: editingProduct ? 'Đã cập nhật sản phẩm!' : 'Đã thêm sản phẩm mới!',
            color: 'green',
          });
          onSuccess(savedProduct);
        } else {
          const errorData: ApiErrorResponse = await res.json().catch(() => ({}));
          notifications.show({
            title: 'Lỗi',
            message: errorData.detail || 'Không thể lưu sản phẩm',
            color: 'red',
          });
        }
      } catch {
        notifications.show({
          title: 'Lỗi',
          message: 'Lỗi kết nối tới máy chủ',
          color: 'red',
        });
      } finally {
        setLoading(false);
      }
    },
    [formData, editingProduct, initialInventory, selectedGenders, menuSports, onSuccess]
  );

  return {
    formData,
    selectedGenders,
    availableBrands,
    availableColors,
    availableShoeSizes,
    availableClothingSizes,
    availableSportSpecs,
    menuSports,
    activeSizeCategory,
    setActiveSizeCategory,
    loading,
    updateField,
    toggleColor,
    toggleSize,
    toggleGender,
    handleStockChange,
    handleChangeSport,
    handleChangeProductType,
    handleToggleCategory,
    handleChangeVariants,
    handleChangeImages,
    handleSubmit,
  };
}
