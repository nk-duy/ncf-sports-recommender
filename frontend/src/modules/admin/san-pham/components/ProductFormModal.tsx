'use client';

import { X } from 'lucide-react';
import ProductBasicInfoSection from './form/ProductBasicInfoSection';
import ProductPricingStockSection from './form/ProductPricingStockSection';
import ProductCategoryCascade from './form/ProductCategoryCascade';
import ProductColorSelector from './form/ProductColorSelector';
import ProductSizeSelector from './form/ProductSizeSelector';
import ProductVariantMatrix from './form/ProductVariantMatrix';
import ProductImageUploader from './form/ProductImageUploader';
import { useProductForm } from '../hooks/useProductForm';
import type { AdminProductItem } from '../types';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (savedProduct?: AdminProductItem) => void;
  editingProduct?: AdminProductItem | null;
}

function ProductFormModalContent({
  onClose,
  onSuccess,
  editingProduct,
}: Omit<ProductFormModalProps, 'isOpen'>) {
  const {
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
  } = useProductForm({ editingProduct, onSuccess });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="px-8 py-5 border-b border-gray-100 flex items-center justify-between bg-white sticky top-0 z-10">
          <div>
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">
              {editingProduct ? 'Chỉnh sửa Sản phẩm' : 'Thêm Sản phẩm Thể Thao Mới'}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Nhập đầy đủ thông tin chuẩn thể thao và lưu kho
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
            aria-label="Đóng hộp thoại"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Body Form */}
        <div className="p-8 overflow-y-auto w-full">
          <form id="product-form" onSubmit={handleSubmit} className="flex flex-col gap-6 w-full">
            {/* Row 1 & 2: SKU, Tên, Thương hiệu & Đối tượng */}
            <ProductBasicInfoSection
              isEditing={Boolean(editingProduct)}
              productId={formData.product_id}
              name={formData.name}
              brand={formData.brand}
              availableBrands={availableBrands}
              selectedGenders={selectedGenders}
              onChangeProductId={(val) => updateField('product_id', val)}
              onChangeName={(val) => updateField('name', val)}
              onChangeBrand={(val) => updateField('brand', val)}
              onToggleGender={toggleGender}
            />

            {/* Row 3: Giá nhập, Giá bán, Tồn kho & Cảnh báo Lãi/Lỗ */}
            <ProductPricingStockSection
              importPrice={formData.import_price}
              price={formData.price}
              stock={formData.stock}
              onChangeImportPrice={(val) => updateField('import_price', val)}
              onChangePrice={(val) => updateField('price', val)}
              onChangeStock={handleStockChange}
            />

            {/* Row 4: Sport Type, Product Type & Subcategories */}
            <ProductCategoryCascade
              sportType={formData.sport_type}
              productType={formData.product_type}
              selectedCategories={formData.category}
              menuSports={menuSports}
              onChangeSport={handleChangeSport}
              onChangeProductType={handleChangeProductType}
              onToggleCategory={handleToggleCategory}
            />

            {/* Row 5: COLORS Swatches */}
            <ProductColorSelector
              availableColors={availableColors}
              selectedColors={formData.colors}
              onToggleColor={toggleColor}
            />

            {/* Row 6: SIZES Smart Tabs */}
            <ProductSizeSelector
              selectedSizes={formData.sizes}
              availableClothingSizes={availableClothingSizes}
              availableShoeSizes={availableShoeSizes}
              availableSportSpecs={availableSportSpecs}
              activeCategory={activeSizeCategory}
              setActiveCategory={setActiveSizeCategory}
              onToggleSize={toggleSize}
            />

            {/* Row 6.5: Ma trận Tồn kho theo Biến thể */}
            <ProductVariantMatrix
              colors={formData.colors}
              sizes={formData.sizes}
              variants={formData.variants}
              productId={formData.product_id}
              targetTotalStock={formData.stock}
              onChangeVariants={handleChangeVariants}
            />

            {/* Row 7: Images */}
            <ProductImageUploader
              images={formData.images}
              imageUrl={formData.image_url}
              onChangeImages={handleChangeImages}
            />

            {/* Row 8: Description */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Mô tả chi tiết sản phẩm
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => updateField('description', e.target.value)}
                rows={4}
                className="w-full p-3.5 border border-gray-300 rounded-xl text-sm resize-y focus:ring-2 focus:ring-blue-500 outline-none"
                placeholder="Nhập chất liệu, công nghệ, chính sách bảo hành..."
              />
            </div>
          </form>
        </div>

        {/* Modal Footer */}
        <div className="px-8 py-4 border-t border-gray-100 flex justify-end gap-3 bg-gray-50 mt-auto">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 border border-gray-300 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
          >
            Trở về
          </button>
          <button
            type="submit"
            form="product-form"
            disabled={loading}
            className="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
          >
            {loading ? 'Đang lưu...' : 'Lưu Sản phẩm'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProductFormModal({
  isOpen,
  onClose,
  onSuccess,
  editingProduct,
}: ProductFormModalProps) {
  if (!isOpen) return null;

  return (
    <ProductFormModalContent
      key={editingProduct ? editingProduct.product_id : 'new'}
      onClose={onClose}
      onSuccess={onSuccess}
      editingProduct={editingProduct}
    />
  );
}
