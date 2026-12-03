'use client';

import React, { useEffect, useState } from 'react';
import { X, History, User, Clock, ArrowRight, FileEdit, Power, PlusCircle } from 'lucide-react';
import { getAuthHeaders } from '@/shared/lib/authHeader';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import type { AdminProductItem, ProductEditLogItem } from '../types';
import { formatProductPrice, formatVnDateTime } from '../utils/productHelpers';

interface ProductHistoryModalProps {
  isOpen: boolean;
  product: AdminProductItem | null;
  onClose: () => void;
}

const FIELD_LABELS: Record<string, string> = {
  name: 'Tên sản phẩm',
  price: 'Giá bán',
  import_price: 'Giá nhập',
  stock: 'Tồn kho',
  brand: 'Thương hiệu',
  sport_type: 'Môn thể thao',
  product_type: 'Loại sản phẩm',
  gender: 'Đối tượng',
  discount_percent: 'Giảm giá (%)',
  discount_end_date: 'Hạn giảm giá',
  is_active: 'Trạng thái kinh doanh',
  is_hidden: 'Hiển thị cửa hàng',
  is_deleted: 'Thùng rác',
  sizes: 'Kích cỡ',
  colors: 'Màu sắc',
  category: 'Danh mục',
  description: 'Mô tả sản phẩm',
  image_url: 'Ảnh đại diện',
  variants: 'Phân loại biến thể',
};

function formatFieldValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  if (field === 'price' || field === 'import_price') {
    const num = Number(value);
    return Number.isNaN(num) ? String(value) : formatProductPrice(num);
  }
  if (field === 'discount_percent') {
    return `${value}%`;
  }
  if (field === 'is_active') {
    return value ? 'Đang kinh doanh' : 'Ngừng kinh doanh';
  }
  if (field === 'is_hidden') {
    return value ? 'Đang ẩn' : 'Đang hiển thị';
  }
  if (field === 'is_deleted') {
    return value ? 'Trong thùng rác' : 'Khôi phục về kho';
  }
  if (field === 'discount_end_date' && typeof value === 'string') {
    return formatVnDateTime(value);
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : 'Trống';
  }
  if (field === 'description' && typeof value === 'string' && value.length > 80) {
    return `${value.slice(0, 80)}...`;
  }
  if (field === 'image_url' && typeof value === 'string' && value.length > 50) {
    return `${value.slice(0, 50)}...`;
  }
  return String(value);
}

function getActionMeta(action?: string) {
  if (action === 'create') {
    return {
      label: 'Tạo mới sản phẩm',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      Icon: PlusCircle,
    };
  }
  if (action === 'status_change') {
    return {
      label: 'Đổi trạng thái',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
      Icon: Power,
    };
  }
  return {
    label: 'Cập nhật thông tin',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    Icon: FileEdit,
  };
}

export default function ProductHistoryModal({
  isOpen,
  product,
  onClose,
}: ProductHistoryModalProps) {
  const [fetched, setFetched] = useState<{
    productId: string;
    history: ProductEditLogItem[];
    updatedBy: string | null;
    updatedAt: string | null;
  } | null>(null);
  const [loadingProductId, setLoadingProductId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !product) return;
    const targetId = product.product_id;

    let cancelled = false;
    const loadHistory = async () => {
      try {
        const res = await fetch(
          `${resolveApiBaseUrl()}/products/${targetId}/history`,
          { headers: getAuthHeaders() }
        );
        if (res.ok && !cancelled) {
          const data = await res.json();
          setFetched({
            productId: targetId,
            history: Array.isArray(data.edit_history) ? data.edit_history : [],
            updatedBy: data.updated_by || null,
            updatedAt: data.updated_at || null,
          });
        }
      } catch {
        // Giữ dữ liệu fallback đã có từ bảng sản phẩm
      } finally {
        if (!cancelled) {
          setLoadingProductId((prev) => (prev === targetId ? null : prev));
        }
      }
    };

    void Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingProductId(targetId);
        void loadHistory();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const isMatchedFetch = fetched?.productId === product.product_id;
  const fallbackHistory = Array.isArray(product.edit_history)
    ? [...product.edit_history].reverse()
    : [];
  const history = isMatchedFetch ? fetched.history : fallbackHistory;
  const updatedBy = isMatchedFetch ? fetched.updatedBy : (product.updated_by || null);
  const updatedAt = isMatchedFetch ? fetched.updatedAt : (product.updated_at || null);
  const loading = loadingProductId === product.product_id && !isMatchedFetch;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="fixed inset-0" onClick={onClose} />

      <div
        className="relative z-10 w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <History size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-900">Lịch sử chỉnh sửa sản phẩm</h2>
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                  {product.product_id}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate mt-0.5">{product.name}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center transition cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        {/* Summary bar */}
        <div className="px-6 py-3 bg-indigo-50/50 border-b border-indigo-100/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <User size={14} className="text-indigo-600" />
            <span>
              Cập nhật cuối bởi:{' '}
              <strong className="text-slate-900">{updatedBy || 'Chưa ghi nhận'}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-700">
            <Clock size={14} className="text-indigo-600" />
            <span>
              Thời gian:{' '}
              <strong className="text-slate-900 tabular-nums">
                {formatVnDateTime(updatedAt)}
              </strong>
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {loading && history.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Đang tải lịch sử chỉnh sửa...
            </div>
          ) : history.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <History size={22} />
              </div>
              <p className="text-sm font-semibold text-slate-700">Chưa có lịch sử chỉnh sửa</p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Các lần cập nhật giá bán, giá nhập, tồn kho hoặc chuyển trạng thái kinh doanh sau này sẽ được hệ thống tự động lưu vết tại đây.
              </p>
            </div>
          ) : (
            <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {history.map((log, idx) => {
                const { label, badgeClass, Icon } = getActionMeta(log.action);
                const changeEntries = Object.entries(log.changes || {});

                return (
                  <div
                    key={`${log.edited_at}-${idx}`}
                    className="relative bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs"
                  >
                    {/* Timeline dot */}
                    <span className="absolute -left-[22px] top-5 w-3.5 h-3.5 rounded-full bg-indigo-600 ring-4 ring-white" />

                    {/* Top row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeClass}`}
                        >
                          <Icon size={12} />
                          {label}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{log.edited_by}</span>
                        {log.edited_by_email && (
                          <span className="text-xs text-slate-400">({log.edited_by_email})</span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-slate-500 tabular-nums flex items-center gap-1">
                        <Clock size={12} />
                        {formatVnDateTime(log.edited_at)}
                      </span>
                    </div>

                    {/* Changes list */}
                    {changeEntries.length > 0 ? (
                      <div className="mt-3 space-y-2">
                        {changeEntries.map(([field, diff]) => (
                          <div
                            key={field}
                            className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-2 items-center text-xs bg-slate-50/80 px-3 py-2 rounded-xl border border-slate-100"
                          >
                            <div className="sm:col-span-3 font-semibold text-slate-700">
                              {FIELD_LABELS[field] || field}
                            </div>
                            <div className="sm:col-span-9 flex flex-wrap items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/70 line-through break-all">
                                {formatFieldValue(field, diff?.old)}
                              </span>
                              <ArrowRight size={13} className="text-slate-400 shrink-0" />
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 font-semibold break-all">
                                {formatFieldValue(field, diff?.new)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2.5 text-xs text-slate-500 italic">
                        Đã lưu lại bản ghi mà không thay đổi thông số chính.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            Tổng cộng: <strong className="text-slate-800">{history.length}</strong> bản ghi lịch sử
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}

