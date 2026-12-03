'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BadgePercent,
  Flame,
  Package,
  PackageCheck,
  Pencil,
  TrendingDown,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  LowStockAlertItem,
  SlowMovingAlertItem,
  TopProductAnalyticsItem,
} from '../types';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=400&q=80';

const BAR_COLORS = [
  '#2563eb',
  '#3b82f6',
  '#0284c7',
  '#0ea5e9',
  '#14b8a6',
  '#10b981',
  '#22c55e',
  '#6366f1',
  '#8b5cf6',
  '#94a3b8',
];

interface TopProductTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: TopProductAnalyticsItem }>;
  formatPrice: (price: number) => string;
}

function TopProductTooltip({ active, payload, formatPrice }: TopProductTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xs p-3.5 rounded-xl shadow-xl border border-slate-200 text-xs max-w-[280px] space-y-2">
      <div className="border-b border-slate-100 pb-1.5">
        <div className="flex items-center gap-1.5 mb-0.5">
          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
            Top #{item.rank}
          </span>
          <span className="text-[10px] font-semibold text-slate-400">{item.sport_type}</span>
        </div>
        <p className="font-bold text-slate-900 leading-snug">{item.name}</p>
      </div>

      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Số lượng đã bán:</span>
          <span className="font-bold text-blue-700">{item.quantity_sold} sản phẩm</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Doanh thu:</span>
          <span className="font-bold text-slate-900">{formatPrice(item.revenue)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate-500">Lợi nhuận gộp:</span>
          <span
            className={`font-bold ${
              item.gross_profit < 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatPrice(item.gross_profit)} ({item.margin_percent}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100">
          <span className="text-slate-500">Tồn kho hiện tại:</span>
          <span
            className={`font-bold ${
              item.stock <= 3
                ? 'text-rose-600'
                : item.stock < 10
                  ? 'text-amber-600'
                  : 'text-slate-700'
            }`}
          >
            {item.stock} chiếc
          </span>
        </div>
      </div>
    </div>
  );
}

interface TopProductsAndInventoryProps {
  topProducts: TopProductAnalyticsItem[];
  lowStockProducts: LowStockAlertItem[];
  slowMovingProducts: SlowMovingAlertItem[];
  lowStockTotalCount: number;
  slowMovingTotalCount: number;
  formatPrice: (price: number) => string;
}

export default function TopProductsAndInventory({
  topProducts,
  lowStockProducts,
  slowMovingProducts,
  lowStockTotalCount,
  slowMovingTotalCount,
  formatPrice,
}: TopProductsAndInventoryProps) {
  const [inventoryTab, setInventoryTab] = useState<'low_stock' | 'slow_moving'>('low_stock');

  const chartHeight = Math.max(300, topProducts.length * 36);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
      {/* Cột trái (1/2): Top 10 Sản phẩm bán chạy nhất (Horizontal Bar Chart) */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-orange-50 text-orange-500 flex items-center justify-center shrink-0">
              <Flame size={18} />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Top 10 Sản phẩm bán chạy nhất
              </h2>
              <p className="text-xs text-slate-500">
                Xếp hạng theo số lượng bán · Di chuột để xem doanh thu &amp; lợi nhuận
              </p>
            </div>
          </div>
          <Link
            href="/admin/san-pham"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 whitespace-nowrap"
          >
            Xem kho <ArrowRight size={13} />
          </Link>
        </div>

        {topProducts.length > 0 ? (
          <div className="w-full" style={{ height: `${chartHeight}px` }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topProducts}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 6, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <YAxis
                  type="category"
                  dataKey="short_name"
                  width={150}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: '#f8fafc' }}
                  content={<TopProductTooltip formatPrice={formatPrice} />}
                />
                <Bar
                  dataKey="quantity_sold"
                  name="Số lượng bán"
                  radius={[0, 6, 6, 0]}
                  barSize={20}
                >
                  {topProducts.map((entry, idx) => (
                    <Cell
                      key={`top-bar-${entry.product_id}-${idx}`}
                      fill={BAR_COLORS[idx % BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="flex-1 min-h-[300px] flex flex-col items-center justify-center text-center px-6 bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
            <Package size={38} className="text-slate-300 mb-2" />
            <p className="text-sm font-bold text-slate-700">Chưa có sản phẩm bán ra trong kỳ</p>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              Dữ liệu Top 10 sẽ tự động cập nhật ngay khi có đơn hàng hợp lệ trong khoảng thời gian lọc.
            </p>
          </div>
        )}
      </div>

      {/* Cột phải (1/2): Bảng Cảnh báo kho hàng (2 Tab chuyển đổi) */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 flex flex-col overflow-hidden">
        {/* Header + Tabs */}
        <div className="p-5 pb-3 border-b border-slate-100 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${
                  inventoryTab === 'low_stock'
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-amber-50 text-amber-600'
                }`}
              >
                {inventoryTab === 'low_stock' ? (
                  <AlertTriangle size={18} />
                ) : (
                  <TrendingDown size={18} />
                )}
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  Cảnh báo &amp; Quản trị Kho hàng
                </h2>
                <p className="text-xs text-slate-500">
                  Phát hiện sớm nguy cơ đứt hàng và hàng tồn đọng vốn
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-100/80 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setInventoryTab('low_stock')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                inventoryTab === 'low_stock'
                  ? 'bg-white text-rose-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Sắp hết hàng</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                  inventoryTab === 'low_stock'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {lowStockTotalCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setInventoryTab('slow_moving')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                inventoryTab === 'slow_moving'
                  ? 'bg-white text-amber-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Bán chậm / Tồn kho cao</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                  inventoryTab === 'slow_moving'
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {slowMovingTotalCount}
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        {inventoryTab === 'low_stock' ? (
          <div className="flex-1 overflow-y-auto max-h-[380px] divide-y divide-slate-100">
            {lowStockProducts.length > 0 ? (
              lowStockProducts.map((product) => {
                const isCritical = product.stock <= 3;
                const isOutOfStock = product.stock <= 0;

                return (
                  <div
                    key={product.product_id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={product.image_url || FALLBACK_IMG}
                        alt={product.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                        className="size-11 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p
                          className="text-xs sm:text-sm font-semibold text-slate-900 truncate"
                          title={product.name}
                        >
                          {product.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                          <span className="font-mono">{product.product_id}</span>
                          <span>•</span>
                          <span>{product.sport_type}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border tabular-nums ${
                          isCritical
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        <AlertTriangle size={11} />
                        {isOutOfStock ? 'Hết hàng (0)' : `Còn ${product.stock}`}
                      </span>

                      <Link
                        href={`/admin/san-pham?search=${encodeURIComponent(product.product_id)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold transition"
                        title="Đi tới trang quản lý để nhập thêm kho"
                      >
                        <Pencil size={12} />
                        <span>Sửa</span>
                      </Link>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-14 px-6 flex flex-col items-center justify-center text-center">
                <PackageCheck size={40} className="text-emerald-500 mb-2" />
                <p className="text-sm font-bold text-slate-800">Tồn kho khỏe mạnh</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Không có sản phẩm đang kinh doanh nào có tồn kho dưới 10 chiếc.
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Gợi ý xả kho cho Admin */}
            <div className="mx-5 mt-3 mb-2 p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-amber-900 leading-relaxed">
                <strong>Gợi ý chiến lược:</strong> Các sản phẩm dưới đây có tồn kho cao (≥ 10) nhưng bán ≤ 2 chiếc trong 30 ngày qua. Nên tạo chương trình giảm giá xả kho để thu hồi vốn.
              </p>
              <Link
                href="/admin/san-pham-khuyen-mai"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition whitespace-nowrap"
              >
                <BadgePercent size={13} />
                Tạo khuyến mãi
              </Link>
            </div>

            <div className="flex-1 overflow-y-auto max-h-[305px] divide-y divide-slate-100">
              {slowMovingProducts.length > 0 ? (
                slowMovingProducts.map((product) => (
                  <div
                    key={product.product_id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={product.image_url || FALLBACK_IMG}
                        alt={product.name}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                        className="size-11 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p
                          className="text-xs sm:text-sm font-semibold text-slate-900 truncate"
                          title={product.name}
                        >
                          {product.name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 flex-wrap tabular-nums">
                          <span>Tồn: <strong className="text-slate-800">{product.stock}</strong></span>
                          <span>•</span>
                          <span className="text-rose-600 font-semibold">
                            Bán 30d: {product.sold_30d}
                          </span>
                          <span>•</span>
                          <span>Vốn tồn: {formatPrice(product.inventory_value)}</span>
                        </div>
                      </div>
                    </div>

                    <Link
                      href={`/admin/san-pham?search=${encodeURIComponent(product.product_id)}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold transition shrink-0"
                      title="Thiết lập giảm giá hoặc điều chỉnh giá bán"
                    >
                      <BadgePercent size={12} />
                      <span>Xả kho</span>
                    </Link>
                  </div>
                ))
              ) : (
                <div className="py-12 px-6 flex flex-col items-center justify-center text-center">
                  <PackageCheck size={38} className="text-emerald-500 mb-2" />
                  <p className="text-sm font-bold text-slate-800">Không có hàng tồn đọng chậm</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Các sản phẩm tồn kho cao đều có sức tiêu thụ ổn định trong 30 ngày gần nhất.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
