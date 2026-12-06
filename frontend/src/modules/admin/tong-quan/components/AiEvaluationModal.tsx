'use client';

import { useState } from 'react';
import { FileSpreadsheet, Sparkles, X } from 'lucide-react';
import type { EvaluationMetricsData } from '../types';
import HyperparametersSection from './eval/HyperparametersSection';
import TrainingChartsSection from './eval/TrainingChartsSection';
import BenchmarkTableSection from './eval/BenchmarkTableSection';

interface AiEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  metricsData: EvaluationMetricsData | null;
  onExportReport?: () => void | Promise<void>;
}

export default function AiEvaluationModal({
  isOpen,
  onClose,
  metricsData,
  onExportReport,
}: AiEvaluationModalProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'hyperparams' | 'charts' | 'benchmark'>(
    'all'
  );
  const [isExporting, setIsExporting] = useState(false);

  if (!isOpen) return null;

  const handleExportClick = async () => {
    if (!onExportReport || isExporting) return;
    setIsExporting(true);
    try {
      await onExportReport();
    } finally {
      setIsExporting(false);
    }
  };

  const dataset = metricsData?.dataset_summary;
  const hyperparams = metricsData?.hyperparameters;
  const evalMetrics = metricsData?.evaluation_metrics;
  const epochHistory = metricsData?.epoch_history ?? [];
  const benchmarkComparison = metricsData?.benchmark_comparison ?? [];
  const firstEpoch = epochHistory[0];
  const lastEpoch = epochHistory.at(-1);
  const popularity = benchmarkComparison.find((row) => row.method === 'Popularity');
  const reportReady = Boolean(dataset && hyperparams && evalMetrics && firstEpoch && lastEpoch && popularity);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="fixed inset-0" onClick={onClose} />

      <div
        className="relative w-[95vw] max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-10 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-blue-50/80 via-white to-indigo-50/80 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
              <Sparkles size={20} />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">
                Thực nghiệm &amp; Đánh giá Mô hình NCF
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Filter Navigation */}
        <div className="px-4 sm:px-6 py-2 sm:py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between overflow-x-auto gap-2 shrink-0">
          <div className="flex items-center gap-1.5 shrink-0">
            {(
              [
                ['all', 'Toàn bộ Báo cáo'],
                ['hyperparams', 'Siêu tham số'],
                ['charts', 'Biểu đồ Huấn luyện'],
                ['benchmark', 'Bảng Đối sánh Mô hình'],
              ] as const
            ).map(([tabKey, label]) => (
              <button
                key={tabKey}
                onClick={() => setActiveTab(tabKey)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === tabKey
                    ? 'bg-white text-blue-700 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-6 sm:space-y-8 text-slate-800">
          {dataset && hyperparams && evalMetrics && firstEpoch && lastEpoch && popularity ? (
            <>
              {(activeTab === 'all' || activeTab === 'hyperparams') && (
                <HyperparametersSection dataset={dataset} hyperparams={hyperparams} evalMetrics={evalMetrics} />
              )}

              {(activeTab === 'all' || activeTab === 'charts') && (
                <TrainingChartsSection
                  epochHistory={epochHistory}
                  firstEpochLoss={firstEpoch.bce_loss}
                  lastEpochLoss={lastEpoch.bce_loss}
                  finalLoss={evalMetrics.final_bce_loss.toFixed(4)}
                  finalHr8={evalMetrics.hr_at_8}
                />
              )}

              {(activeTab === 'all' || activeTab === 'benchmark') && (
                <BenchmarkTableSection
                  benchmarkComparison={benchmarkComparison}
                  finalLoss={evalMetrics.final_bce_loss.toFixed(4)}
                  popLoss={popularity.bce_loss.toFixed(4)}
                  finalHr8={evalMetrics.hr_at_8}
                  finalNdcg8={evalMetrics.ndcg_at_8}
                />
              )}
            </>
          ) : (
            <p role="status">Chưa có kết quả theo quy trình đánh giá hiện tại. Hãy chạy lại huấn luyện NCF.</p>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end flex-wrap gap-3 shrink-0">
          <div className="flex items-center gap-3">
            {reportReady && onExportReport && (
              <button
                type="button"
                onClick={handleExportClick}
                disabled={isExporting}
                className="flex items-center gap-2 h-9 px-4 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 disabled:cursor-not-allowed text-white transition-all shadow-xs cursor-pointer"
              >
                <FileSpreadsheet size={15} />
                <span>
                  {isExporting ? 'Đang xuất báo cáo...' : 'Xuất Báo Cáo Thực Nghiệm (Excel)'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-all cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
