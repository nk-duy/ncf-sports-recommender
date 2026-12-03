'use client';

import ProductFormModal from './ProductFormModal';
import ProductDetailModal from './ProductDetailModal';
import ProductHistoryModal from './ProductHistoryModal';
import ProductDiscountModal from './ProductDiscountModal';
import ProductConfirmModal from './ProductConfirmModal';
import BulkDiscountModal from './BulkDiscountModal';
import type { AdminProductItem, ConfirmModalState } from '../types';

interface ProductManagerModalsProps {
  isFormOpen: boolean;
  onCloseForm: () => void;
  onFormSuccess: (savedProduct?: AdminProductItem) => void;
  editingProduct: AdminProductItem | null;
  viewingProduct: AdminProductItem | null;
  onCloseDetail: () => void;
  onEditFromDetail: (product: AdminProductItem) => void;
  onToggleVisibility: (product: AdminProductItem) => void;
  onToggleActiveStatus: (product: AdminProductItem) => void;
  historyProduct: AdminProductItem | null;
  onViewHistory: (product: AdminProductItem) => void;
  onCloseHistory: () => void;
  isDiscountModalOpen: boolean;
  onCloseDiscountModal: () => void;
  selectedProductForDiscount: AdminProductItem | null;
  discountValue: number;
  setDiscountValue: (value: number) => void;
  discountEndDate: string;
  setDiscountEndDate: (value: string) => void;
  onSaveDiscount: () => void;
  confirmModal: ConfirmModalState | null;
  onCloseConfirmModal: () => void;
  isBulkDiscountOpen: boolean;
  onCloseBulkDiscount: () => void;
  selectedCount: number;
  onBulkApplyDiscount: (discountPercent: number, endDate: string | null) => Promise<void>;
  formatPrice: (price: number) => string;
}

export default function ProductManagerModals({
  isFormOpen,
  onCloseForm,
  onFormSuccess,
  editingProduct,
  viewingProduct,
  onCloseDetail,
  onEditFromDetail,
  onToggleVisibility,
  onToggleActiveStatus,
  historyProduct,
  onViewHistory,
  onCloseHistory,
  isDiscountModalOpen,
  onCloseDiscountModal,
  selectedProductForDiscount,
  discountValue,
  setDiscountValue,
  discountEndDate,
  setDiscountEndDate,
  onSaveDiscount,
  confirmModal,
  onCloseConfirmModal,
  isBulkDiscountOpen,
  onCloseBulkDiscount,
  selectedCount,
  onBulkApplyDiscount,
  formatPrice,
}: ProductManagerModalsProps) {
  return (
    <>
      {/* 4. Product Form Modal (Thêm / Chỉnh sửa sản phẩm) */}
      <ProductFormModal
        isOpen={isFormOpen}
        onClose={onCloseForm}
        onSuccess={onFormSuccess}
        editingProduct={editingProduct}
      />

      {/* 5. Product Detail Modal (Khi click vào tên / ảnh sản phẩm) */}
      <ProductDetailModal
        isOpen={Boolean(viewingProduct)}
        product={viewingProduct}
        onClose={onCloseDetail}
        onEdit={onEditFromDetail}
        onToggleVisibility={onToggleVisibility}
        onToggleActiveStatus={onToggleActiveStatus}
        onViewHistory={onViewHistory}
        formatPrice={formatPrice}
      />

      {/* 5.5. Product Edit History Modal */}
      <ProductHistoryModal
        isOpen={Boolean(historyProduct)}
        product={historyProduct}
        onClose={onCloseHistory}
      />

      {/* 6. Discount Modal */}
      <ProductDiscountModal
        isOpen={isDiscountModalOpen}
        onClose={onCloseDiscountModal}
        selectedProduct={selectedProductForDiscount}
        discountValue={discountValue}
        setDiscountValue={setDiscountValue}
        discountEndDate={discountEndDate}
        setDiscountEndDate={setDiscountEndDate}
        onSave={onSaveDiscount}
      />

      {/* 7. Protection & Confirm Delete Modal */}
      <ProductConfirmModal modal={confirmModal} onClose={onCloseConfirmModal} />

      {/* 8. Bulk Discount Modal */}
      <BulkDiscountModal
        isOpen={isBulkDiscountOpen}
        onClose={onCloseBulkDiscount}
        selectedCount={selectedCount}
        onApply={onBulkApplyDiscount}
      />
    </>
  );
}

