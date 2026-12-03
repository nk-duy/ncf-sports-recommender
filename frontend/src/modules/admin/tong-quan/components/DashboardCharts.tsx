'use client';

import { BarChart3, PieChart as PieChartIcon } from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryRevenuePoint, DateRangeKey, RevenueProfitPoint } from '../types';

const CATEGORY_COLORS = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ef4444',
  '#06b6d4',
  '#ec4899',
  '#64748b',
];

function formatCompactVnd(val: number): string {
  const num = Number(val) || 0;
  if (num === 0) return '0 đ';
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1_000_000_000) {
    const b = abs / 1_000_000_000;
    return `${sign}${Number.isInteger(b) ? b : b.toFixed(1)} tỷ`;
  }
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    return `${sign}${Number.isInteger(m) ? m : m.toFixed(1)} tr`;
  }
  if (abs >= 1_000) {
    return `${sign}${Math.round(abs / 1_000)}k`;
  }
  return `${sign}${abs}`;
}

interface ComboTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: RevenueProfitPoint }>;
  formatPrice: (price: number) => string;
}

function RevenueProfitTooltip({ active, payload, formatPrice }: ComboTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xs p-3.5 rounded-xl shadow-xl border border-slate-200 text-xs min-w-[210px] space-y-2">
      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
        <span className="font-bold text-slate-900 text-sm">Kỳ: {point.label}</span>
        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold tabular-nums">
          {point.orders} đơn
        </span>
      </div>
      <div className="space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" />
            Doanh thu:
          </span>
          <span className="font-bold text-slate-900">{formatPrice(point.revenue)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Lợi nhuận gộp:
          </span>
          <span
            className={`font-bold ${
              point.gross_profit < 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatPrice(point.gross_profit)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100">
          <span className="text-slate-500">Biên lợi nhuận gộp:</span>
          <span className="font-bold text-indigo-700">{point.margin_percent}%</span>
        </div>
      </div>
    </div>
  );
}

interface DonutTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: CategoryRevenuePoint }>;
  formatPrice: (price: number) => string;
}

function CategoryDonutTooltip({ active, payload, formatPrice }: DonutTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const cat = payload[0]?.payload;
  if (!cat) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xs p-3 rounded-xl shadow-xl border border-slate-200 text-xs space-y-1.5 min-w-[190px]">
      <p className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-1">{cat.name}</p>
      <div className="flex items-center justify-between gap-3 tabular-nums">
        <span className="text-slate-500">Doanh thu:</span>
        <span className="font-bold text-blue-700">{formatPrice(cat.revenue)}</span>
      </div>
      <div className="flex items-center justify-between gap-3 tabular-nums">
        <span className="text-slate-500">Tỷ trọng:</span>
        <span className="font-bold text-slate-900">{cat.share_percent}%</span>
      </div>
      <div className="flex items-center justify-between gap-3 tabular-nums">
        <span className="text-slate-500">Lợi nhuận gộp:</span>
        <span className="font-bold text-emerald-700">{formatPrice(cat.gross_profit)}</span>
      </div>
      <div className="flex items-center justify-between gap-3 tabular-nums">
        <span className="text-slate-500">Số lượng bán:</span>
        <span className="font-semibold text-slate-700">{cat.quantity_sold} SP</span>
      </div>
    </div>
  );
}

interface DashboardChartsProps {
  revenueProfitSeries: RevenueProfitPoint[];
  categoryRevenue: CategoryRevenuePoint[];
  dateRange: DateRangeKey;
  formatPrice: (price: number) => string;
}

const RANGE_TITLE_MAP: Record<DateRangeKey, string> = {
  '7d': '7 ngày qua',
  '30d': '30 ngày qua',
  '12m': '12 tháng qua',
  all: 'Toàn thời gian',
};

export default function DashboardCharts({
  revenueProfitSeries,
  categoryRevenue,
  dateRange,
  formatPrice,
}: DashboardChartsProps) {
  const hasFinancialData = revenueProfitSeries.some(
    (item) => item.revenue > 0 || item.gross_profit !== 0 || item.orders > 0
  );
  const totalCategoryRevenue = categoryRevenue.reduce((sum, item) => sum + item.revenue, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Cột trái (2/3 = 8/12): Combo Chart Doanh thu & Lợi nhuận gộp */}
      <div className="lg:col-span-8 bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Doanh thu &amp; Lợi nhuận gộp theo thời gian
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Cột: Doanh thu hợp lệ · Đường: Lợi nhuận gộp ({RANGE_TITLE_MAP[dateRange]})
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] font-semibold text-slate-600">
            Đơn vị: VNĐ
          </span>
        </div>

        <div className="h-[310px] w-full">
          {hasFinancialData ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={revenueProfitSeries}
                margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="revenueBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.92} />
                    <stop offset="100%" stopColor="#93c5fd" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  interval={dateRange === '30d' ? 3 : 0}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={formatCompactVnd}
                  width={68}
                />
                <Tooltip content={<RevenueProfitTooltip formatPrice={formatPrice} />} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  height={32}
                  iconType="circle"
                  wrapperStyle={{ fontSize: '12px', fontWeight: 600 }}
                />
                <Bar
                  dataKey="revenue"
                  name="Doanh thu"
                  fill="url(#revenueBarGrad)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
                <Line
                  type="monotone"
                  dataKey="gross_profit"
                  name="Lợi nhuận gộp"
                  stroke="#10b981"
                  strokeWidth={2.8}
                  dot={{ r: 3.5, fill: '#10b981', strokeWidth: 2, stroke: '#ffffff' }}
                  activeDot={{ r: 6, fill: '#059669', strokeWidth: 2, stroke: '#ffffff' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
              <BarChart3 size={40} className="text-slate-300 mb-2.5" />
              <p className="text-sm font-bold text-slate-700">
                Chưa có đơn hàng hợp lệ trong {RANGE_TITLE_MAP[dateRange].toLowerCase()}
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Hãy thử chuyển bộ lọc thời gian sang &quot;12 tháng qua&quot; hoặc &quot;Tất cả&quot; để xem lịch sử doanh thu và lợi nhuận gộp.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Cột phải (1/3 = 4/12): Donut Chart Cơ cấu doanh thu theo Danh mục thể thao */}
      <div className="lg:col-span-4 bg-white p-5 rounded-2xl shadow-xs border border-slate-200/80 flex flex-col justify-between">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Cơ cấu Doanh thu Ngành hàng
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Tỷ trọng doanh thu theo bộ môn thể thao
          </p>
        </div>

        {categoryRevenue.length > 0 && totalCategoryRevenue > 0 ? (
          <div className="flex flex-col gap-3 mt-2 flex-1 justify-between">
            <div className="relative h-[205px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryRevenue}
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={86}
                    paddingAngle={2.5}
                    dataKey="revenue"
                    nameKey="name"
                    stroke="none"
                  >
                    {categoryRevenue.map((entry, idx) => (
                      <Cell
                        key={`cat-${entry.name}-${idx}`}
                        fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CategoryDonutTooltip formatPrice={formatPrice} />} />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Total Label */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Tổng ngành hàng
                </span>
                <span className="text-sm font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {formatCompactVnd(totalCategoryRevenue)}
                </span>
              </div>
            </div>

            {/* Category Breakdown List */}
            <div className="space-y-2 max-h-[125px] overflow-y-auto pr-1">
              {categoryRevenue.map((cat, idx) => (
                <div
                  key={cat.name}
                  className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-50 last:border-b-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="size-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                    />
                    <span className="font-semibold text-slate-700 truncate" title={cat.name}>
                      {cat.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-bold text-slate-900">{formatCompactVnd(cat.revenue)}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[10px] min-w-[42px] text-center">
                      {cat.share_percent}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="h-[300px] mt-3 flex flex-col items-center justify-center text-center px-4 bg-slate-50/60 rounded-xl border border-dashed border-slate-200">
            <PieChartIcon size={38} className="text-slate-300 mb-2" />
            <p className="text-sm font-bold text-slate-700">Chưa có cơ cấu doanh thu</p>
            <p className="text-xs text-slate-500 mt-1">
              Chưa phát sinh đơn hàng trong khoảng thời gian đã chọn.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
