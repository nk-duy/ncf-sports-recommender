'use client';

import { Award, Tag } from 'lucide-react';
import { TARGET_GENDER_OPTIONS } from '../../utils/productFormHelpers';

interface ProductBasicInfoSectionProps {
  isEditing: boolean;
  productId: string;
  name: string;
  brand: string;
  availableBrands: string[];
  selectedGenders: string[];
  onChangeProductId: (value: string) => void;
  onChangeName: (value: string) => void;
  onChangeBrand: (value: string) => void;
  onToggleGender: (gender: string) => void;
}

export default function ProductBasicInfoSection({
  isEditing,
  productId,
  name,
  brand,
  availableBrands,
  selectedGenders,
  onChangeProductId,
  onChangeName,
  onChangeBrand,
  onToggleGender,
}: ProductBasicInfoSectionProps) {
  return (
    <>
      {/* Row 1: ID & Name */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1">
            Mã định danh (SKU)
          </label>
          <input
            type="text"
            disabled={isEditing}
            value={productId}
            onChange={(e) => onChangeProductId(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm disabled:bg-gray-100 font-mono"
            placeholder="VD: KADY-SP-001"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-semibold text-gray-700 mb-1">Tên Sản phẩm *</label>
          <input
            required
            type="text"
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none"
            placeholder="Ví dụ: Giày Đá Bóng Nike Mercurial Vapor 15..."
          />
        </div>
      </div>

      {/* Row 2: Thương hiệu & Đối tượng */}
      <div className="flex flex-col gap-4">
        {/* Block Thương hiệu */}
        <div className="bg-blue-50/40 p-4 rounded-xl border border-blue-100">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
              <Award size={16} className="text-blue-600" />
              Thương hiệu
            </label>
            {!brand && (
              <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                Không có thương hiệu
              </span>
            )}
          </div>
          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <select
              value={brand}
              onChange={(e) => onChangeBrand(e.target.value)}
              className="flex-1 min-w-[200px] px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm bg-white font-medium focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            >
              <option value="">-- Không có thương hiệu --</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Hoặc nhập khác..."
              value={brand}
              onChange={(e) => onChangeBrand(e.target.value)}
              className="w-full sm:w-44 px-3 py-2 border border-gray-300 rounded-xl text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            />
            {brand && (
              <button
                type="button"
                onClick={() => onChangeBrand('')}
                className="px-3 py-2 text-xs font-semibold text-gray-500 hover:text-red-600 bg-gray-100 hover:bg-red-50 rounded-xl transition border border-gray-200 cursor-pointer shrink-0"
                title="Xóa thương hiệu"
              >
                Bỏ chọn
              </button>
            )}
          </div>
        </div>

        {/* Block Đối tượng */}
        <div className="bg-blue-50/40 p-4 rounded-xl border border-blue-100">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
              <Tag size={16} className="text-blue-600" />
              Đối tượng
            </label>
            <span className="text-xs font-bold text-blue-600">
              Đã chọn: {selectedGenders.join(', ')}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {TARGET_GENDER_OPTIONS.map((g) => {
              const isSelected = selectedGenders.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => onToggleGender(g)}
                  className={`py-2.5 px-3 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm ring-2 ring-blue-500/20'
                      : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300'
                  }`}
                >
                  {isSelected && <span>✓</span>}
                  <span>{g}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

