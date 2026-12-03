'use client';
import React from 'react';
import {
  Eye,
  EyeOff,
  Edit,
  Trash2,
  BadgePercent,
  RefreshCcw,
  ChevronUp,
  ChevronDown,
  AlertTriangle,
  Info,
  History,
  Power,
  PowerOff,
  ShoppingBag,
} from 'lucide-react';
import type { AdminProductItem, ProductTabType } from '../types';
import { formatVnDateTime } from '../utils/productHelpers';

const FALLBACK_PRODUCT_IMG =
  'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=500&auto=format&fit=crop&q=80';

interface ProductTableProps {
  products: AdminProductItem[];
  loading: boolean;
  currentPage: number;
  itemsPerPage: number;
  activeTab: ProductTabType;
  sortConfig: { key: string; direction: 'asc' | 'desc' } | null;
  handleSort: (key: string) => void;
  formatPrice: (price: number) => string;
  getDisplayTags: (product: AdminProductItem) => string[];
  handleEdit: (product: AdminProductItem) => void;
  handleToggleVisibility: (product: AdminProductItem) => void;
  handleToggleActiveStatus: (product: AdminProductItem) => void;
  handleSoftDelete: (product: AdminProductItem) => void;
  handleRestore: (product: AdminProductItem) => void;
  handleDelete: (id: string) => void;
  openDiscountModal: (product: AdminProductItem) => void;
  onViewDetail?: (product: AdminProductItem) => void;
  onViewHistory: (product: AdminProductItem) => void;
  // Bulk selection props
  selectedProductIds?: string[];
  onToggleSelect?: (productId: string) => void;
  onToggleSelectAll?: () => void;
  isAllSelected?: boolean;
}

export default function ProductTable({
  products,
  loading,
  currentPage,
  itemsPerPage,
  activeTab,
  sortConfig,
  handleSort,
  formatPrice,
  getDisplayTags,
  handleEdit,
  handleToggleVisibility,
  handleToggleActiveStatus,
  handleRestore,
  handleDelete,
  openDiscountModal,
  onViewDetail,
  onViewHistory,
  selectedProductIds = [],
  onToggleSelect,
  onToggleSelectAll,
  isAllSelected = false,
}: ProductTableProps) {
  return (
    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50/90 text-slate-500 font-semibold border-b border-slate-200/80 select-none">
            <tr>
              {/* Checkbox Select All */}
              <th className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 w-10 text-center">
                <input
                  type="checkbox"
                  checked={isAllSelected && products.length > 0}
                  onChange={onToggleSelectAll}
                  disabled={loading || products.length === 0}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer transition"
                  title={isAllSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả sản phẩm trang này'}
                />
              </th>
              <th className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-2.5 w-10 text-center">
                STT
              </th>
              <th
                className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 cursor-pointer hover:bg-slate-100 transition"
                onClick={() => handleSort('name')}
              >
                <div className="flex items-center gap-1">
                  Sản phẩm
                  {sortConfig?.key === 'name' &&
                    (sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                </div>
              </th>
              <th className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3">
                Trạng thái
              </th>
              <th
                className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 cursor-pointer hover:bg-slate-100 transition"
                onClick={() => handleSort('stock')}
              >
                <div className="flex items-center gap-1">
                  Kho & Tồn
                  {sortConfig?.key === 'stock' &&
                    (sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                </div>
              </th>
              <th
                className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 cursor-pointer hover:bg-slate-100 transition"
                onClick={() => handleSort('import_price')}
              >
                <div className="flex items-center gap-1">
                  Giá nhập
                  {sortConfig?.key === 'import_price' &&
                    (sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                </div>
              </th>
              <th
                className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 cursor-pointer hover:bg-slate-100 transition"
                onClick={() => handleSort('price')}
              >
                <div className="flex items-center gap-1">
                  Giá bán
                  {sortConfig?.key === 'price' &&
                    (sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                </div>
              </th>
              <th
                className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 cursor-pointer hover:bg-slate-100 transition"
                onClick={() => handleSort('profit')}
              >
                <div className="flex items-center gap-1">
                  Lợi nhuận
                  {sortConfig?.key === 'profit' &&
                    (sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                </div>
              </th>
              <th
                className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 cursor-pointer hover:bg-slate-100 transition"
                onClick={() => handleSort('updated_at')}
              >
                <div className="flex items-center gap-1">
                  Cập nhật lần cuối
                  {sortConfig?.key === 'updated_at' &&
                    (sortConfig.direction === 'asc' ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
                </div>
              </th>
              <th className="whitespace-nowrap text-xs font-semibold tracking-wider text-slate-500 uppercase py-3 px-3 text-right">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={10} className="px-6 py-10 text-center text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : products.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-6 py-10 text-center text-slate-500">
                  Không tìm thấy sản phẩm nào
                </td>
              </tr>
            ) : (
              products.map((product, index) => {
                const stockNum = product.stock !== undefined ? product.stock : 100;
                const isSelected = selectedProductIds.includes(product.product_id);
                const isOutOfStock = stockNum <= 0;
                const isLowStock = stockNum > 0 && stockNum <= 5;
                const isActive = product.is_active !== false;
                const orderCount = product.order_count || 0;
                const hasOrders = Boolean(product.has_orders) || orderCount > 0;

                const importPrice = Number(product.import_price || 0);
                const sellingPrice = Number(product.price || 0);
                const profit = sellingPrice - importPrice;
                const isLoss = importPrice > 0 && profit < 0;
                const profitMargin =
                  sellingPrice > 0 && importPrice > 0
                    ? Math.round((profit / sellingPrice) * 100)
                    : null;
                const historyCount = Array.isArray(product.edit_history)
                  ? product.edit_history.length
                  : 0;

                return (
                  <tr
                    key={`${product.product_id}-${index}`}
                    className={`transition border-b border-slate-100 ${
                      isSelected
                        ? 'bg-blue-50/60 hover:bg-blue-50'
                        : !isActive
                          ? 'bg-slate-50/80 hover:bg-slate-100/70'
                          : isOutOfStock
                            ? 'bg-rose-50/20 hover:bg-rose-50/40'
                            : isLowStock
                              ? 'bg-amber-50/20 hover:bg-amber-50/40'
                              : 'hover:bg-slate-50/70'
                    }`}
                  >
                    {/* Checkbox Single */}
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect && onToggleSelect(product.product_id)}
                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer transition"
                      />
                    </td>

                    <td className="px-2.5 py-3 text-center text-slate-500 font-medium whitespace-nowrap w-10 text-xs tabular-nums">
                      {(currentPage - 1) * itemsPerPage + index + 1}
                    </td>

                    {/* Sản phẩm */}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          onClick={() => onViewDetail && onViewDetail(product)}
                          className="relative shrink-0 size-12 cursor-pointer group rounded-lg overflow-hidden border border-slate-200"
                          title="Click để xem chi tiết sản phẩm"
                        >
                          <img
                            src={product.image_url || FALLBACK_PRODUCT_IMG}
                            alt={product.name}
                            onError={(e) => {
                              e.currentTarget.src = FALLBACK_PRODUCT_IMG;
                            }}
                            className={`size-12 object-cover rounded-lg transition-transform duration-200 group-hover:scale-110 ${
                              !isActive ? 'grayscale opacity-70' : ''
                            }`}
                          />
                          <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-lg">
                            <Eye size={16} className="text-white drop-shadow" />
                          </div>
                          {product.is_hidden && (
                            <span
                              className="absolute -top-1.5 -right-1.5 bg-amber-500 text-white p-0.5 rounded-full shadow-sm z-10"
                              title="Sản phẩm đang bị ẩn"
                            >
                              <EyeOff size={11} />
                            </span>
                          )}
                          {product.is_deleted && (
                            <span
                              className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white p-0.5 rounded-full shadow-sm z-10"
                              title="Trong thùng rác"
                            >
                              <Trash2 size={11} />
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => onViewDetail && onViewDetail(product)}
                              className={`font-semibold truncate max-w-[200px] text-left hover:text-blue-600 transition-colors cursor-pointer ${
                                !isActive ? 'text-slate-500 line-through' : 'text-slate-900'
                              }`}
                              title={`Xem chi tiết: ${product.name}`}
                            >
                              {product.name}
                            </button>
                            {product.brand && (
                              <span className="whitespace-nowrap inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                {product.brand}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[11px] text-slate-500">
                            <span className="font-mono text-slate-500">{product.product_id}</span>
                            {getDisplayTags(product)
                              .slice(0, 2)
                              .map((tag, i) => (
                                <span
                                  key={i}
                                  className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-medium"
                                >
                                  {tag}
                                </span>
                              ))}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Trạng thái kinh doanh */}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        {product.is_deleted ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Thùng rác
                          </span>
                        ) : !isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-700 border border-slate-300">
                            <PowerOff size={11} />
                            Ngừng kinh doanh
                          </span>
                        ) : product.is_hidden ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <EyeOff size={11} />
                            Đang ẩn
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Đang bán
                          </span>
                        )}

                        {hasOrders && (
                          <span
                            className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200/70"
                            title={`Sản phẩm đã xuất hiện trong ${orderCount} đơn hàng (được bảo vệ khỏi xóa cứng)`}
                          >
                            <ShoppingBag size={10} />
                            {orderCount} đơn hàng
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Kho & Tồn */}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <span
                          className={`whitespace-nowrap inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium tabular-nums ${
                            isOutOfStock
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : isLowStock
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                          }`}
                        >
                          {(isOutOfStock || isLowStock) && (
                            <AlertTriangle
                              size={12}
                              className={isOutOfStock ? 'text-rose-600 animate-pulse' : 'text-amber-600'}
                            />
                          )}
                          {isOutOfStock ? 'Hết hàng (0)' : isLowStock ? `Sắp hết (${stockNum})` : `${stockNum} chiếc`}
                        </span>
                      </div>
                    </td>

                    {/* Giá nhập */}
                    <td className="px-3 py-3 font-sans tabular-nums text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {importPrice > 0 ? formatPrice(importPrice) : <span className="text-slate-400 italic">Chưa nhập</span>}
                    </td>

                    {/* Giá bán */}
                    <td className="px-3 py-3 font-sans tabular-nums font-bold text-slate-900 whitespace-nowrap">
                      {(product.discount_percent || 0) > 0 ? (
                        <div className="flex flex-col">
                          <span className="text-[11px] text-slate-400 line-through tabular-nums">
                            {formatPrice(sellingPrice)}
                          </span>
                          <span className="text-blue-600 tabular-nums text-xs">
                            {formatPrice(sellingPrice * (1 - (product.discount_percent || 0) / 100))}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs">{formatPrice(sellingPrice)}</span>
                      )}
                    </td>

                    {/* Lợi nhuận (Giá bán - Giá nhập) */}
                    <td className="px-3 py-3 font-sans tabular-nums whitespace-nowrap">
                      {importPrice > 0 ? (
                        <div className="flex flex-col items-start">
                          <span
                            className={`text-xs font-bold inline-flex items-center gap-1 ${
                              isLoss
                                ? 'text-rose-600'
                                : profit > 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            {isLoss && <AlertTriangle size={12} className="text-rose-500" />}
                            {profit > 0 ? `+${formatPrice(profit)}` : formatPrice(profit)}
                          </span>
                          {profitMargin !== null && (
                            <span
                              className={`text-[10px] font-semibold ${
                                isLoss ? 'text-rose-500' : 'text-slate-400'
                              }`}
                            >
                              {isLoss ? 'Đang bán lỗ' : `Biên ${profitMargin}%`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>

                    {/* Cập nhật lần cuối */}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-slate-800 truncate max-w-[135px]" title={product.updated_by || 'Hệ thống'}>
                          {product.updated_by || 'Hệ thống'}
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {formatVnDateTime(product.updated_at)}
                        </span>
                      </div>
                    </td>

                    {/* Thao tác */}
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1">
                        {activeTab === 'trash' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onViewHistory(product)}
                              className="size-8 inline-flex items-center justify-center text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors duration-150 cursor-pointer"
                              title="Xem lịch sử chỉnh sửa"
                              aria-label="Xem lịch sử chỉnh sửa"
                            >
                              <History size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRestore(product)}
                              className="size-8 inline-flex items-center justify-center text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors duration-150 cursor-pointer"
                              title="Khôi phục lại sản phẩm"
                              aria-label="Khôi phục lại sản phẩm"
                            >
                              <RefreshCcw size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={hasOrders}
                              onClick={() => !hasOrders && handleDelete(product.product_id)}
                              className={`size-8 inline-flex items-center justify-center rounded-lg transition-colors duration-150 ${
                                hasOrders
                                  ? 'text-slate-300 bg-slate-50 cursor-not-allowed'
                                  : 'text-rose-600 hover:bg-rose-50 cursor-pointer'
                              }`}
                              title={
                                hasOrders
                                  ? `Không thể xóa sản phẩm đã phát sinh ${orderCount} đơn hàng. Vui lòng dùng trạng thái Ngừng kinh doanh.`
                                  : 'Xóa vĩnh viễn'
                              }
                              aria-label="Xóa vĩnh viễn"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onViewDetail && onViewDetail(product)}
                              className="size-8 inline-flex items-center justify-center text-blue-600 hover:bg-blue-50 rounded-lg transition-colors duration-150 cursor-pointer"
                              title="Xem chi tiết sản phẩm"
                              aria-label="Xem chi tiết sản phẩm"
                            >
                              <Info size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onViewHistory(product)}
                              className="relative size-8 inline-flex items-center justify-center text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors duration-150 cursor-pointer"
                              title={`Lịch sử chỉnh sửa (${historyCount} lần)`}
                              aria-label="Xem lịch sử chỉnh sửa"
                            >
                              <History size={16} />
                              {historyCount > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-indigo-600 text-white text-[9px] font-bold flex items-center justify-center">
                                  {historyCount > 9 ? '9+' : historyCount}
                                </span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openDiscountModal(product)}
                              className="size-8 inline-flex items-center justify-center text-amber-600 hover:bg-amber-50 rounded-lg transition-colors duration-150 cursor-pointer"
                              title="Thiết lập giảm giá"
                              aria-label="Thiết lập giảm giá"
                            >
                              <BadgePercent size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActiveStatus(product)}
                              className={`size-8 inline-flex items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer ${
                                isActive
                                  ? 'text-slate-600 hover:bg-slate-100 hover:text-rose-600'
                                  : 'text-emerald-600 hover:bg-emerald-50'
                              }`}
                              title={
                                isActive
                                  ? 'Ngừng kinh doanh sản phẩm (ẩn khỏi khách hàng, giữ nguyên lịch sử đơn)'
                                  : 'Mở bán lại sản phẩm'
                              }
                              aria-label={isActive ? 'Ngừng kinh doanh' : 'Mở bán lại'}
                            >
                              {isActive ? <PowerOff size={16} /> : <Power size={16} />}
                            </button>
                            {activeTab === 'hidden' && (
                              <button
                                type="button"
                                onClick={() => handleToggleVisibility(product)}
                                className="size-8 inline-flex items-center justify-center text-teal-600 hover:bg-teal-50 rounded-lg transition-colors duration-150 cursor-pointer"
                                title="Hiện lại sản phẩm ra cửa hàng"
                                aria-label="Hiện lại sản phẩm ra cửa hàng"
                              >
                                <Eye size={16} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleEdit(product)}
                              className="size-8 inline-flex items-center justify-center text-blue-600 hover:bg-blue-50 rounded-lg transition-colors duration-150 cursor-pointer"
                              title="Chỉnh sửa sản phẩm"
                              aria-label="Chỉnh sửa sản phẩm"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={hasOrders}
                              onClick={() => !hasOrders && handleDelete(product.product_id)}
                              className={`size-8 inline-flex items-center justify-center rounded-lg transition-colors duration-150 ${
                                hasOrders
                                  ? 'text-slate-300 bg-slate-50 cursor-not-allowed'
                                  : 'text-rose-600 hover:bg-rose-50 cursor-pointer'
                              }`}
                              title={
                                hasOrders
                                  ? `Không thể xóa sản phẩm đã phát sinh ${orderCount} đơn hàng. Vui lòng bấm nút Ngừng kinh doanh.`
                                  : 'Xóa sản phẩm'
                              }
                              aria-label="Xóa sản phẩm"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
