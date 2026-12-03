'use client';

import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Eye,
  Filter,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import type { ConversionFunnelData, DateRangeKey } from '../types';

interface ConversionFunnelSectionProps {
  funnel: ConversionFunnelData;
  dateRange: DateRangeKey;
  onOpenEvaluationModal?: () => void;
}

const STEP_THEMES = [
  {
    bg: 'bg-blue-50/70',
    border: 'border-blue-200/80',
    iconBg: 'bg-blue-600 text-white',
    barBg: 'bg-gradient-to-r from-blue-600 to-blue-400',
    badge: 'bg-blue-100 text-blue-700',
    Icon: Eye,
  },
  {
    bg: 'bg-indigo-50/70',
    border: 'border-indigo-200/80',
    iconBg: 'bg-indigo-600 text-white',
    barBg: 'bg-gradient-to-r from-indigo-600 to-violet-400',
    badge: 'bg-indigo-100 text-indigo-700',
    Icon: ShoppingCart,
  },
  {
    bg: 'bg-emerald-50/70',
    border: 'border-emerald-200/80',
    iconBg: 'bg-emerald-600 text-white',
    barBg: 'bg-gradient-to-r from-emerald-600 to-teal-400',
    badge: 'bg-emerald-100 text-emerald-700',
    Icon: CheckCircle2,
  },
];

const RANGE_LABELS: Record<DateRangeKey, string> = {
  '7d': '7 ngày qua',
  '30d': '30 ngày qua',
  '12m': '12 tháng qua',
  all: 'Toàn thời gian',
};

export default function ConversionFunnelSection({
  funnel,
  dateRange,
  onOpenEvaluationModal,
}: ConversionFunnelSectionProps) {
  const steps = funnel.steps || [];
  const maxCount = Math.max(...steps.map((s) => s.count), 1);
  const hasAnySignal = steps.some((s) => s.count > 0);

  return (
    <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Filter size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                Phễu chuyển đổi hành vi khách hàng (Conversion Funnel)
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {RANGE_LABELS[dateRange]}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Dữ liệu hành vi thực tế từ collection <code className="font-mono text-slate-700">interactions</code> &amp;{' '}
              <code className="font-mono text-slate-700">orders</code> — nguồn tín hiệu huấn luyện trực tiếp cho mô hình gợi ý NCF
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200/80 text-xs">
            <span className="text-emerald-800">Tỷ lệ chuyển đổi tổng thể: </span>
            <strong className="text-emerald-700 text-sm tabular-nums">
              {funnel.overall_conversion_rate}%
            </strong>
          </div>
          {onOpenEvaluationModal && (
            <button
              type="button"
              onClick={onOpenEvaluationModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <BrainCircuit size={14} className="text-indigo-300" />
              <span>Xem đánh giá NCF</span>
            </button>
          )}
        </div>
      </div>

      {/* Funnel Visualization */}
      {hasAnySignal ? (
        <div className="space-y-5">
          {/* 3 Step Cards connected with conversion arrows */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {steps.map((step, idx) => {
              const theme = STEP_THEMES[idx] || STEP_THEMES[0];
              const Icon = theme.Icon;
              const widthPct =
                step.count > 0 ? Math.max(12, Math.min(100, Math.round((step.count / maxCount) * 100))) : 0;

              return (
                <div
                  key={step.key}
                  className={`relative p-4 rounded-2xl border ${theme.bg} ${theme.border} flex flex-col justify-between gap-3`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBg}`}>
                        <Icon size={17} />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Bước {idx + 1}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900 leading-tight">
                          {step.label}
                        </h3>
                      </div>
                    </div>

                    {idx > 0 && (
                      <span
                        className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${theme.badge}`}
                        title="Tỷ lệ chuyển đổi so với bước liền trước"
                      >
                        <ArrowRight size={11} />
                        {step.conversion_from_prev}%
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                        {step.count.toLocaleString('vi-VN')}
                      </p>
                      <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                        {idx === 0
                          ? '100% đầu phễu'
                          : `${step.conversion_from_top}% từ lượt xem`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{step.detail}</p>
                  </div>

                  {/* Proportional Funnel Bar */}
                  <div className="w-full h-2.5 bg-white/90 rounded-full overflow-hidden border border-slate-200/70">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${theme.barBg}`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* NCF Data Feed Footer Strip */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-indigo-600 shrink-0" />
              <span>
                Tín hiệu hành vi nạp vào mô hình gợi ý <strong>NCF</strong> trong kỳ:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {funnel.total_interactions_in_range.toLocaleString('vi-VN')}
                </strong>{' '}
                tương tác (Tổng tích lũy toàn hệ thống:{' '}
                <strong className="text-indigo-700 tabular-nums">
                  {funnel.total_interactions_all_time.toLocaleString('vi-VN')}
                </strong>
                )
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap tabular-nums text-[11px]">
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                View: <strong>{funnel.raw_breakdown.view}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                Click: <strong>{funnel.raw_breakdown.click}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                Giỏ hàng: <strong>{funnel.raw_breakdown.add_to_cart}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                Yêu thích: <strong>{funnel.raw_breakdown.wishlist}</strong>
              </span>
              <span className="px-2 py-0.5 rounded bg-white border border-slate-200">
                Mua hàng: <strong>{funnel.raw_breakdown.valid_orders}</strong>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="py-10 px-6 flex flex-col items-center justify-center text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
          <Filter size={36} className="text-slate-300 mb-2" />
          <p className="text-sm font-bold text-slate-700">
            Chưa ghi nhận tương tác hành vi trong {RANGE_LABELS[dateRange].toLowerCase()}
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md">
            Chuyển bộ lọc thời gian sang &quot;12 tháng qua&quot; hoặc &quot;Tất cả&quot; để quan sát toàn bộ phễu chuyển đổi từ lượt xem đến đơn hàng.
          </p>
        </div>
      )}
    </div>
  );
}

