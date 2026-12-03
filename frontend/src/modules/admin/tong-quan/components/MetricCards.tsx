'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Clock,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import type { DashboardKpis, DateRangeKey } from '../types';

interface MetricCardsProps {
  kpis: DashboardKpis;
  dateRange: DateRangeKey;
  formatPrice: (price: number) => string;
}

export default function MetricCards({ kpis, dateRange, formatPrice }: MetricCardsProps) {
  const hasGrowth = kpis.revenue_growth_percent !== null && dateRange !== 'all';
  const isPositiveGrowth = (kpis.revenue_growth_percent ?? 0) >= 0;
  const isHighCancel = kpis.cancel_rate_percent >= 15;
  const hasStockAlert = kpis.low_stock_count > 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {/* 1. Tổng doanh thu */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between hover:shadow-sm hover:border-blue-200 transition-all">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Tổng doanh thu
          </span>
          <div className="size-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Banknote size={20} />
          </div>
        </div>

        <div className="mt-3">
          <p className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
            {formatPrice(kpis.total_revenue)}
          </p>
          <div className="flex items-center justify-between gap-2 mt-2 text-xs">
            {hasGrowth ? (
              <span
                className={`inline-flex items-center gap-0.5 font-bold tabular-nums ${
                  isPositiveGrowth ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {isPositiveGrowth ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                {isPositiveGrowth ? '+' : ''}
                {kpis.revenue_growth_percent}%
                <span className="font-normal text-slate-400 ml-1">so với kỳ trước</span>
              </span>
            ) : (
              <span className="text-slate-500 tabular-nums">
                Đơn TB (AOV):{' '}
                <strong className="text-slate-700">{formatPrice(kpis.aov)}</strong>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 2. Tổng lợi nhuận gộp */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between hover:shadow-sm hover:border-emerald-200 transition-all">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Tổng lợi nhuận gộp
          </span>
          <div className="size-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp size={20} />
          </div>
        </div>

        <div className="mt-3">
          <p
            className={`text-2xl font-bold tabular-nums tracking-tight ${
              kpis.gross_profit < 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatPrice(kpis.gross_profit)}
          </p>
          <div className="flex items-center justify-between gap-2 mt-2 text-xs flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70 tabular-nums">
              Biên LN gộp: {kpis.gross_margin_percent}%
            </span>
            {kpis.used_fallback_cost_items > 0 && (
              <span
                className="text-[11px] text-slate-400"
                title="Một số sản phẩm cũ chưa có giá nhập thực tế nên hệ thống tạm ước tính 70% giá bán"
              >
                *Có ước tính 70%
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Tổng đơn hàng */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between hover:shadow-sm hover:border-indigo-200 transition-all">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Tổng đơn hàng
          </span>
          <div className="size-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <ShoppingBag size={20} />
          </div>
        </div>

        <div className="mt-3">
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
              {kpis.total_orders.toLocaleString('vi-VN')}
            </p>
            <span className="text-xs text-slate-500 tabular-nums">
              ({kpis.valid_orders.toLocaleString('vi-VN')} hợp lệ)
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-2 text-xs flex-wrap">
            <span
              className={`font-semibold tabular-nums ${
                isHighCancel ? 'text-rose-600' : 'text-slate-600'
              }`}
            >
              Tỷ lệ hủy: <strong>{kpis.cancel_rate_percent}%</strong>
            </span>
            <Link
              href="/admin/don-hang"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 font-bold hover:bg-amber-100 transition tabular-nums"
              title="Đi tới danh sách đơn chờ xác nhận"
            >
              <Clock size={11} />
              Chờ duyệt: {kpis.pending_orders}
            </Link>
          </div>
        </div>
      </div>

      {/* 4. Cảnh báo kho */}
      <div
        className={`bg-white p-5 rounded-2xl shadow-xs border flex flex-col justify-between hover:shadow-sm transition-all ${
          hasStockAlert
            ? 'border-rose-200/90 hover:border-rose-300'
            : 'border-slate-200/80 hover:border-emerald-200'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Cảnh báo kho (&lt; 10)
          </span>
          <div
            className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
              hasStockAlert ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            <AlertTriangle size={20} />
          </div>
        </div>

        <div className="mt-3">
          <div className="flex items-baseline gap-2">
            <p
              className={`text-2xl font-bold tabular-nums tracking-tight ${
                hasStockAlert ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {kpis.low_stock_count.toLocaleString('vi-VN')}
            </p>
            <span className="text-xs text-slate-500">sản phẩm đang bán</span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-2 text-xs flex-wrap">
            <span className="text-rose-600 font-semibold tabular-nums">
              Hết hàng: <strong>{kpis.out_of_stock_count}</strong>
            </span>
            <span className="text-slate-500 tabular-nums">
              Bán chậm 30d: <strong className="text-slate-800">{kpis.slow_moving_count}</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
