'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { getAuthHeaders } from '@/shared/lib/authHeader';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import type {
  AdminProductItem,
  ConfirmModalState,
  ProductSortConfig,
  ProductTabCounts,
  ProductTabType,
} from '../types';
import {
  filterAndSortProducts,
  getProductCategoryArray,
  mapProductTag,
} from '../utils/productHelpers';
import { exportProductsToExcel } from '../utils/exportProductsExcel';
import { useProductBulkActions } from './useProductBulkActions';

const ITEMS_PER_PAGE = 10;

interface ProductDependenciesResponse {
  can_delete: boolean;
  reason?: string;
  ai_warning?: string;
  interaction_count?: number;
  order_count?: number;
  review_count?: number;
}

interface AttributesBrandsResponse {
  brands?: string[];
}

interface ApiErrorResponse {
  detail?: string;
}

export function useProductManager() {
  const apiUrl = resolveApiBaseUrl();

  const [products, setProducts] = useState<AdminProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Search states
  const [searchQuery, setSearchQueryState] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('search') || '';
    }
    return '';
  });
  const [selectedCategory, setSelectedCategoryState] = useState<string>('');
  const [selectedBrand, setSelectedBrandState] = useState<string>('');
  const [selectedStockStatus, setSelectedStockStatusState] = useState<string>('');
  const [availableBrands, setAvailableBrands] = useState<string[]>([]);
  const [activeTab, setActiveTabState] = useState<ProductTabType>('all');

  // Pagination & Sorting states
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [sortConfig, setSortConfig] = useState<ProductSortConfig | null>(null);

  // Modals state
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<AdminProductItem | null>(null);
  const editRequest = useRef<AbortController | null>(null);
  const [viewingProduct, setViewingProduct] = useState<AdminProductItem | null>(null);
  const [historyProduct, setHistoryProduct] = useState<AdminProductItem | null>(null);
  const [isDiscountModalOpen, setIsDiscountModalOpen] = useState<boolean>(false);
  const [selectedProductForDiscount, setSelectedProductForDiscount] =
    useState<AdminProductItem | null>(null);
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [discountEndDate, setDiscountEndDate] = useState<string>('');
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);

  const bulkActions = useProductBulkActions(apiUrl, setProducts);

  const setSearchQuery = useCallback((q: string) => {
    setSearchQueryState(q);
    setCurrentPage(1);
  }, []);

  const setSelectedCategory = useCallback((cat: string) => {
    setSelectedCategoryState(cat);
    setCurrentPage(1);
  }, []);

  const setSelectedBrand = useCallback((brand: string) => {
    setSelectedBrandState(brand);
    setCurrentPage(1);
  }, []);

  const setSelectedStockStatus = useCallback((status: string) => {
    setSelectedStockStatusState(status);
    setCurrentPage(1);
  }, []);

  const setActiveTab = useCallback((tab: ProductTabType) => {
    setActiveTabState(tab);
    setCurrentPage(1);
  }, []);

  const fetchBrands = useCallback(async () => {
    try {
      const res = await fetch(`${apiUrl}/attributes`);
      if (res.ok) {
        const data: AttributesBrandsResponse = await res.json();
        if (data.brands && data.brands.length > 0) {
          setAvailableBrands(data.brands);
          return;
        }
      }
    } catch {
      // Fallback sang localStorage
    }
    try {
      const saved = localStorage.getItem('admin_brands');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setAvailableBrands(parsed.filter((b): b is string => typeof b === 'string'));
        }
      }
    } catch {
      // Bỏ qua lỗi đọc storage
    }
  }, [apiUrl]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `${apiUrl}/products?limit=1000&include_hidden=true&include_deleted=true&include_inactive=true&include_order_stats=true`,
        { headers: getAuthHeaders() }
      );
      const data: unknown = await res.json();
      setProducts(Array.isArray(data) ? (data as AdminProductItem[]) : []);
    } catch {
      notifications.show({
        title: 'Lỗi',
        message: 'Lỗi tải danh sách sản phẩm',
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchProducts();
      void fetchBrands();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchProducts, fetchBrands]);

  const handleToggleActiveStatus = useCallback(
    async (product: AdminProductItem) => {
      try {
        const currentlyActive = product.is_active !== false;
        const nextActive = !currentlyActive;
        const res = await fetch(`${apiUrl}/products/${product.product_id}/status`, {
          method: 'PATCH',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ is_active: nextActive }),
        });
        if (res.ok) {
          const updated: AdminProductItem = await res.json();
          setProducts((prev) =>
            prev.map((p) =>
              p.product_id === product.product_id
                ? { ...p, ...updated, has_orders: p.has_orders, order_count: p.order_count }
                : p
            )
          );
          notifications.show({
            title: 'Thành công',
            message: nextActive
              ? `Đã mở bán lại sản phẩm "${product.name}"`
              : `Đã chuyển "${product.name}" sang trạng thái Ngừng kinh doanh`,
            color: nextActive ? 'green' : 'orange',
          });
        } else {
          const err: ApiErrorResponse | null = await res.json().catch(() => null);
          notifications.show({
            title: 'Lỗi',
            message: err?.detail || 'Không thể cập nhật trạng thái kinh doanh',
            color: 'red',
          });
        }
      } catch {
        notifications.show({ title: 'Lỗi', message: 'Lỗi kết nối máy chủ', color: 'red' });
      }
    },
    [apiUrl]
  );

  const handleDelete = useCallback(
    async (id: string) => {
      try {
        const targetProduct = products.find((p) => p.product_id === id);
        const checkRes = await fetch(`${apiUrl}/products/${id}/check-dependencies`, {
          headers: getAuthHeaders(),
        });
        if (checkRes.ok) {
          const depData: ProductDependenciesResponse = await checkRes.json();
          if (!depData.can_delete) {
            setConfirmModal({
              isOpen: true,
              title: 'Không thể xóa vĩnh viễn',
              message: depData.reason || 'Sản phẩm đang có dữ liệu ràng buộc.',
              isBlocked: true,
              aiWarning: depData.ai_warning,
              interactionCount: depData.interaction_count,
              orderCount: depData.order_count,
              reviewCount: depData.review_count,
              onConfirm: () => setConfirmModal(null),
              onDiscontinue:
                targetProduct && targetProduct.is_active !== false
                  ? async () => {
                      setConfirmModal(null);
                      await handleToggleActiveStatus(targetProduct);
                    }
                  : undefined,
            });
            return;
          }
        }

        setConfirmModal({
          isOpen: true,
          title: 'Xác nhận xóa vĩnh viễn',
          message:
            'Sản phẩm này chưa phát sinh đơn hàng hay đánh giá nào. Bạn có chắc chắn muốn xóa vĩnh viễn khỏi hệ thống không?',
          isBlocked: false,
          onConfirm: async () => {
            setConfirmModal(null);
            try {
              const res = await fetch(`${apiUrl}/products/${id}`, {
                method: 'DELETE',
                headers: getAuthHeaders(),
              });
              if (res.ok) {
                setProducts((prev) => prev.filter((p) => p.product_id !== id));
                notifications.show({
                  title: 'Thành công',
                  message: 'Đã xóa vĩnh viễn sản phẩm khỏi hệ thống',
                  color: 'green',
                });
              } else {
                const err: ApiErrorResponse | null = await res.json().catch(() => null);
                notifications.show({
                  title: 'Không thể xóa',
                  message: err?.detail || 'Có lỗi xảy ra khi xóa',
                  color: 'red',
                });
              }
            } catch {
              notifications.show({ title: 'Lỗi', message: 'Lỗi kết nối máy chủ', color: 'red' });
            }
          },
        });
      } catch {
        notifications.show({
          title: 'Lỗi',
          message: 'Không thể kiểm tra ràng buộc dữ liệu sản phẩm',
          color: 'red',
        });
      }
    },
    [apiUrl, products, handleToggleActiveStatus]
  );

  const handleToggleVisibility = useCallback(
    async (product: AdminProductItem) => {
      try {
        const newStatus = !product.is_hidden;
        const res = await fetch(`${apiUrl}/products/${product.product_id}`, {
          method: 'PUT',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ is_hidden: newStatus }),
        });
        if (res.ok) {
          const updated: AdminProductItem = await res
            .json()
            .catch(() => ({ ...product, is_hidden: newStatus }));
          setProducts((prev) =>
            prev.map((p) =>
              p.product_id === product.product_id
                ? {
                    ...p,
                    ...updated,
                    is_hidden: newStatus,
                    has_orders: p.has_orders,
                    order_count: p.order_count,
                  }
                : p
            )
          );
          notifications.show({
            title: 'Thành công',
            message: 'Cập nhật trạng thái thành công',
            color: 'green',
          });
        }
      } catch {
        notifications.show({ title: 'Lỗi', message: 'Lỗi kết nối máy chủ', color: 'red' });
      }
    },
    [apiUrl]
  );

  const handleSoftDelete = useCallback(
    async (product: AdminProductItem) => {
      try {
        const res = await fetch(`${apiUrl}/products/${product.product_id}`, {
          method: 'PUT',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ is_deleted: true }),
        });
        if (res.ok) {
          const updated: AdminProductItem = await res
            .json()
            .catch(() => ({ ...product, is_deleted: true }));
          setProducts((prev) =>
            prev.map((p) =>
              p.product_id === product.product_id
                ? {
                    ...p,
                    ...updated,
                    is_deleted: true,
                    has_orders: p.has_orders,
                    order_count: p.order_count,
                  }
                : p
            )
          );
          notifications.show({
            title: 'Thành công',
            message: 'Đã chuyển sản phẩm vào thùng rác',
            color: 'green',
          });
        }
      } catch {
        notifications.show({ title: 'Lỗi', message: 'Lỗi kết nối máy chủ', color: 'red' });
      }
    },
    [apiUrl]
  );

  const handleRestore = useCallback(
    async (product: AdminProductItem) => {
      try {
        const res = await fetch(`${apiUrl}/products/${product.product_id}`, {
          method: 'PUT',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ is_deleted: false }),
        });
        if (res.ok) {
          const updated: AdminProductItem = await res
            .json()
            .catch(() => ({ ...product, is_deleted: false }));
          setProducts((prev) =>
            prev.map((p) =>
              p.product_id === product.product_id
                ? {
                    ...p,
                    ...updated,
                    is_deleted: false,
                    has_orders: p.has_orders,
                    order_count: p.order_count,
                  }
                : p
            )
          );
          notifications.show({
            title: 'Thành công',
            message: 'Khôi phục sản phẩm thành công',
            color: 'green',
          });
        }
      } catch {
        notifications.show({ title: 'Lỗi', message: 'Lỗi kết nối máy chủ', color: 'red' });
      }
    },
    [apiUrl]
  );

  const handleUpdateDiscount = useCallback(async () => {
    if (!selectedProductForDiscount) return;
    try {
      const isoEndDate = discountEndDate ? new Date(discountEndDate).toISOString() : null;
      const res = await fetch(`${apiUrl}/products/${selectedProductForDiscount.product_id}`, {
        method: 'PUT',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          discount_percent: Number(discountValue),
          discount_end_date: isoEndDate,
        }),
      });
      if (res.ok) {
        const updated: AdminProductItem = await res.json().catch(() => ({
          ...selectedProductForDiscount,
          discount_percent: Number(discountValue),
          discount_end_date: isoEndDate,
        }));
        setProducts((prev) =>
          prev.map((p) =>
            p.product_id === selectedProductForDiscount.product_id
              ? { ...p, ...updated, has_orders: p.has_orders, order_count: p.order_count }
              : p
          )
        );
        notifications.show({
          title: 'Thành công',
          message: 'Đã cập nhật mức giảm giá!',
          color: 'green',
        });
        setIsDiscountModalOpen(false);
      }
    } catch {
      notifications.show({ title: 'Lỗi', message: 'Lỗi kết nối máy chủ', color: 'red' });
    }
  }, [apiUrl, selectedProductForDiscount, discountEndDate, discountValue]);

  const openDiscountModal = useCallback((product: AdminProductItem) => {
    setSelectedProductForDiscount(product);
    setDiscountValue(product.discount_percent || 0);
    setDiscountEndDate(product.discount_end_date ? product.discount_end_date.substring(0, 16) : '');
    setIsDiscountModalOpen(true);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedCategoryState('');
    setSelectedBrandState('');
    setSelectedStockStatusState('');
    setSearchQueryState('');
    setCurrentPage(1);
  }, []);

  const handleCreateProduct = useCallback(() => {
    editRequest.current?.abort();
    setEditingProduct(null);
    setIsModalOpen(true);
  }, []);

  const handleEditProduct = useCallback(async (product: AdminProductItem) => {
    editRequest.current?.abort();
    const controller = new AbortController();
    editRequest.current = controller;
    try {
      const response = await fetch(`${apiUrl}/products/${encodeURIComponent(product.product_id)}`, {
        headers: getAuthHeaders(),
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Không tải được thông tin sản phẩm hiện tại.');
      const latest: AdminProductItem = await response.json();
      if (controller.signal.aborted) return;
      setEditingProduct({ ...product, ...latest });
      setIsModalOpen(true);
    } catch {
      if (!controller.signal.aborted) {
        notifications.show({ title: 'Lỗi', message: 'Không tải được thông tin sản phẩm hiện tại.', color: 'red' });
      }
    }
  }, [apiUrl]);

  useEffect(() => () => editRequest.current?.abort(), []);

  const handleEditFromDetail = useCallback((product: AdminProductItem) => {
    setViewingProduct(null);
    void handleEditProduct(product);
  }, [handleEditProduct]);

  const handleFormSuccess = useCallback(
    (savedProduct?: AdminProductItem) => {
      if (savedProduct?.brand) {
        const newBrand = savedProduct.brand.trim();
        if (newBrand) {
          setAvailableBrands((prev) =>
            prev.some((b) => b.toLowerCase() === newBrand.toLowerCase()) ? prev : [...prev, newBrand]
          );
        }
      }
      if (!editingProduct) {
        if (savedProduct) {
          setProducts((prev) => [
            savedProduct,
            ...prev.filter((p) => p.product_id !== savedProduct.product_id),
          ]);
        }
        handleResetFilters();
        setActiveTabState('all');
        setCurrentPage(1);
        setSortConfig(null);
      } else if (savedProduct) {
        setProducts((prev) =>
          prev.map((p) => (p.product_id === savedProduct.product_id ? savedProduct : p))
        );
      }
      void fetchProducts();
      setIsModalOpen(false);
    },
    [editingProduct, handleResetFilters, fetchProducts]
  );

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    products.forEach((p) => {
      const rawTags = [p.product_type, p.sport_type, ...getProductCategoryArray(p)].filter(
        (t): t is string => Boolean(t)
      );
      rawTags.forEach((t) => cats.add(mapProductTag(t)));
    });
    return Array.from(cats).sort();
  }, [products]);

  const sortableProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        searchQuery,
        selectedCategory,
        selectedBrand,
        selectedStockStatus,
        activeTab,
        sortConfig,
      }),
    [products, searchQuery, selectedCategory, selectedBrand, selectedStockStatus, activeTab, sortConfig]
  );

  const handleSort = useCallback((key: string) => {
    setSortConfig((prev) => {
      const direction: 'asc' | 'desc' =
        prev && prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc';
      return { key, direction };
    });
  }, []);

  const counts: ProductTabCounts = useMemo(
    () => ({
      all: products.filter((p) => !p.is_deleted && !p.is_hidden).length,
      promo: products.filter(
        (p) => !p.is_deleted && !p.is_hidden && p.is_active !== false && (p.discount_percent || 0) > 0
      ).length,
      discontinued: products.filter((p) => !p.is_deleted && p.is_active === false).length,
      hidden: products.filter((p) => !p.is_deleted && p.is_hidden).length,
      trash: products.filter((p) => p.is_deleted).length,
      low_stock: products.filter(
        (p) => !p.is_deleted && (p.stock !== undefined ? p.stock : 100) <= 5
      ).length,
    }),
    [products]
  );

  const totalPages = Math.ceil(sortableProducts.length / ITEMS_PER_PAGE);
  const currentProducts = useMemo(
    () =>
      sortableProducts.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
      ),
    [sortableProducts, currentPage]
  );

  const isAllVisibleSelected = useMemo(
    () =>
      currentProducts.length > 0 &&
      currentProducts.every((p) => bulkActions.selectedProductIds.includes(p.product_id)),
    [currentProducts, bulkActions.selectedProductIds]
  );

  const handleExportExcel = useCallback(() => {
    exportProductsToExcel(sortableProducts);
  }, [sortableProducts]);

  return {
    products,
    loading,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    selectedBrand,
    setSelectedBrand,
    selectedStockStatus,
    setSelectedStockStatus,
    availableBrands,
    activeTab,
    setActiveTab,
    currentPage,
    setCurrentPage,
    sortConfig,
    itemsPerPage: ITEMS_PER_PAGE,
    isModalOpen,
    setIsModalOpen,
    editingProduct,
    viewingProduct,
    setViewingProduct,
    historyProduct,
    setHistoryProduct,
    isDiscountModalOpen,
    setIsDiscountModalOpen,
    selectedProductForDiscount,
    discountValue,
    setDiscountValue,
    discountEndDate,
    setDiscountEndDate,
    confirmModal,
    setConfirmModal,
    allCategories,
    sortableProducts,
    currentProducts,
    totalPages,
    counts,
    isAllVisibleSelected,
    handleToggleActiveStatus,
    handleDelete,
    handleToggleVisibility,
    handleSoftDelete,
    handleRestore,
    handleUpdateDiscount,
    openDiscountModal,
    handleResetFilters,
    handleCreateProduct,
    handleEditProduct,
    handleEditFromDetail,
    handleFormSuccess,
    handleSort,
    handleExportExcel,
    ...bulkActions,
  };
}
