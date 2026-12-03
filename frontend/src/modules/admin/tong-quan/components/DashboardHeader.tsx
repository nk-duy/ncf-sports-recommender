'use client';

import { Calendar, Download, FlaskConical, RefreshCw } from 'lucide-react';
import type { DateRangeKey } from '../types';

interface DashboardHeaderProps {
  dateRange: DateRangeKey;
  setDateRange: (range: DateRangeKey) => void;
  isRefreshing?: boolean;
  onRefresh: () => void;
  onExportReport: () => void;
  onOpenEvaluationModal?: () => void;
}

const RANGE_OPTIONS: Array<{ key: DateRangeKey; label: string }> = [
  { key: '7d', label: '7 ngày' },
  { key: '30d', label: '30 ngày' },
  { key: '12m', label: '1 năm' },
  { key: 'all', label: 'Tất cả' },
];

export default function DashboardHeader({
  dateRange,
  setDateRange,
  isRefreshing = false,
  onRefresh,
  onExportReport,
  onOpenEvaluationModal,
}: DashboardHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight truncate">
            Dashboard Thống kê Kinh doanh
          </h1>
          {isRefreshing && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
              <RefreshCw size={11} className="animate-spin" />
              Đang cập nhật
            </span>
          )}
        </div>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5 truncate">
          Theo dõi doanh thu, lợi nhuận gộp, tồn kho và hành vi khách hàng
        </p>
      </div>

      <div className="flex items-center justify-end gap-2 flex-wrap lg:flex-nowrap shrink-0">
        {/* Bộ lọc thời gian dạng segmented control gọn gàng */}
        <div
          className="inline-flex items-center h-9 bg-white border border-slate-200 p-1 rounded-xl shadow-2xs shrink-0"
          role="group"
          aria-label="Bộ lọc thời gian thống kê"
        >
          <span className="hidden sm:inline-flex items-center pl-1.5 pr-1 text-slate-400">
            <Calendar size={14} />
          </span>
          {RANGE_OPTIONS.map((option) => {
            const active = dateRange === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setDateRange(option.key)}
                className={`h-7 px-2.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap inline-flex items-center ${
                  active
                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <span className="hidden sm:block h-5 w-px bg-slate-200 shrink-0" aria-hidden="true" />

        {/* Nhóm nút hành động */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center justify-center h-9 w-9 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl shadow-2xs transition cursor-pointer disabled:opacity-60 shrink-0"
            title="Làm mới dữ liệu"
            aria-label="Làm mới dữ liệu"
          >
            <RefreshCw size={15} className={isRefreshing ? 'animate-spin text-blue-600' : 'text-slate-500'} />
          </button>

          {onOpenEvaluationModal && (
            <button
              type="button"
              onClick={onOpenEvaluationModal}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-semibold text-xs sm:text-sm rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
              title="Xem chỉ số thực nghiệm mô hình gợi ý AI (NCF)"
            >
              <FlaskConical size={15} className="shrink-0" />
              <span>Đánh giá NCF</span>
            </button>
          )}

          <button
            type="button"
            onClick={onExportReport}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl shadow-2xs transition cursor-pointer whitespace-nowrap shrink-0"
            title="Xuất báo cáo tổng quan ra file Excel (.xls)"
          >
            <Download size={15} className="text-emerald-600 shrink-0" />
            <span>Xuất Excel</span>
          </button>
        </div>
      </div>
    </div>
  );
}
