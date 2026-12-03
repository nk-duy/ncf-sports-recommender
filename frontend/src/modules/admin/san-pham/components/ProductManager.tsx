'use client';

import ProductToolbar from './ProductToolbar';
import BulkActionsBar from './BulkActionsBar';
import ProductTable from './ProductTable';
import ProductPagination from './ProductPagination';
import ProductManagerModals from './ProductManagerModals';
import { useProductManager } from '../hooks/useProductManager';
import { formatProductPrice, getProductDisplayTags } from '../utils/productHelpers';

export default function ProductManager() {
  const {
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
    itemsPerPage,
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
    selectedProductIds,
    isBulkDiscountOpen,
    setIsBulkDiscountOpen,
    isBulkProcessing,
    handleToggleSelect,
    handleToggleSelectAll,
    handleClearSelection,
    handleBulkHide,
    handleBulkShow,
    handleBulkSoftDelete,
    handleBulkRestore,
    handleBulkApplyDiscount,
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
  } = useProductManager();

  return (
    <div className="space-y-6">
      {/* 1. Toolbar & Filters */}
      <ProductToolbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        counts={counts}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        allCategories={allCategories}
        selectedBrand={selectedBrand}
        setSelectedBrand={setSelectedBrand}
        availableBrands={availableBrands}
        selectedStockStatus={selectedStockStatus}
        setSelectedStockStatus={setSelectedStockStatus}
        handleCreate={handleCreateProduct}
        handleResetFilters={handleResetFilters}
        onExportExcel={handleExportExcel}
      />

      {/* 2. Bulk Actions Bar (Hiển thị khi Admin tick chọn ≥ 1 sản phẩm) */}
      <BulkActionsBar
        selectedCount={selectedProductIds.length}
        totalVisibleCount={currentProducts.length}
        isAllSelected={isAllVisibleSelected}
        onToggleSelectAll={() => handleToggleSelectAll(currentProducts)}
        onClearSelection={handleClearSelection}
        onBulkHide={handleBulkHide}
        onBulkShow={handleBulkShow}
        onBulkSoftDelete={handleBulkSoftDelete}
        onBulkRestore={handleBulkRestore}
        onBulkDiscount={() => setIsBulkDiscountOpen(true)}
        activeTab={activeTab}
        isProcessing={isBulkProcessing}
      />

      {/* 3. Products Table */}
      <ProductTable
        products={currentProducts}
        loading={loading}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        activeTab={activeTab}
        sortConfig={sortConfig}
        handleSort={handleSort}
        formatPrice={formatProductPrice}
        getDisplayTags={getProductDisplayTags}
        handleEdit={handleEditProduct}
        handleToggleVisibility={handleToggleVisibility}
        handleToggleActiveStatus={handleToggleActiveStatus}
        handleSoftDelete={handleSoftDelete}
        handleRestore={handleRestore}
        handleDelete={handleDelete}
        openDiscountModal={openDiscountModal}
        onViewDetail={setViewingProduct}
        onViewHistory={setHistoryProduct}
        selectedProductIds={selectedProductIds}
        onToggleSelect={handleToggleSelect}
        onToggleSelectAll={() => handleToggleSelectAll(currentProducts)}
        isAllSelected={isAllVisibleSelected}
      />

      {/* 4. Pagination */}
      <ProductPagination
        currentPage={currentPage}
        totalPages={totalPages}
        totalProducts={sortableProducts.length}
        itemsPerPage={itemsPerPage}
        setCurrentPage={setCurrentPage}
      />

      {/* 5. All Product Modals */}
      <ProductManagerModals
        isFormOpen={isModalOpen}
        onCloseForm={() => setIsModalOpen(false)}
        onFormSuccess={handleFormSuccess}
        editingProduct={editingProduct}
        viewingProduct={viewingProduct}
        onCloseDetail={() => setViewingProduct(null)}
        onEditFromDetail={handleEditFromDetail}
        onToggleVisibility={handleToggleVisibility}
        onToggleActiveStatus={handleToggleActiveStatus}
        historyProduct={historyProduct}
        onViewHistory={setHistoryProduct}
        onCloseHistory={() => setHistoryProduct(null)}
        isDiscountModalOpen={isDiscountModalOpen}
        onCloseDiscountModal={() => setIsDiscountModalOpen(false)}
        selectedProductForDiscount={selectedProductForDiscount}
        discountValue={discountValue}
        setDiscountValue={setDiscountValue}
        discountEndDate={discountEndDate}
        setDiscountEndDate={setDiscountEndDate}
        onSaveDiscount={handleUpdateDiscount}
        confirmModal={confirmModal}
        onCloseConfirmModal={() => setConfirmModal(null)}
        isBulkDiscountOpen={isBulkDiscountOpen}
        onCloseBulkDiscount={() => setIsBulkDiscountOpen(false)}
        selectedCount={selectedProductIds.length}
        onBulkApplyDiscount={handleBulkApplyDiscount}
        formatPrice={formatProductPrice}
      />
    </div>
  );
}
