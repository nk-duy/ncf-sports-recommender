'use client';

import { useCallback, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { getAuthHeaders } from '@/shared/lib/authHeader';
import DashboardHeader from './DashboardHeader';
import DashboardSkeleton from './DashboardSkeleton';
import MetricCards from './MetricCards';
import DashboardCharts from './DashboardCharts';
import TopProductsAndInventory from './TopProductsAndInventory';
import ConversionFunnelSection from './ConversionFunnelSection';
import AiEvaluationModal from './AiEvaluationModal';
import { useDashboardData } from '../hooks/useDashboardData';
import type { EvaluationMetricsData } from '../types';
import { exportOverviewExcel } from '../utils/exportOverviewExcel';
import { exportNcfEvaluationExcel } from '../utils/exportNcfEvaluationExcel';
import { formatDashboardPrice } from '../utils/formatters';

export default function DashboardManager() {
  const [isEvaluationModalOpen, setIsEvaluationModalOpen] = useState(false);

  const {
    dateRange,
    setDateRange,
    analytics,
    evaluationMetrics,
    isLoading,
    isRefreshing,
    error,
    handleRefresh,
  } = useDashboardData();

  const handleExportReport = useCallback(() => {
    if (!analytics) return;
    exportOverviewExcel({
      analytics,
      evaluationMetrics,
    });
  }, [analytics, evaluationMetrics]);

  const handleExportNcfReport = useCallback(async () => {
    let latestMetrics: EvaluationMetricsData | null = evaluationMetrics;
    try {
      const apiUrl = resolveApiBaseUrl();
      const res = await fetch(`${apiUrl}/admin/evaluation-metrics`, {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        latestMetrics = (await res.json()) as EvaluationMetricsData;
      }
    } catch {
      // Fallback sang dữ liệu evaluationMetrics đã tải sẵn nếu không thể gọi lại API
    }
    exportNcfEvaluationExcel(latestMetrics);
  }, [evaluationMetrics]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (!analytics) {
    return (
      <div className="max-w-7xl mx-auto py-16">
        <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center max-w-lg mx-auto space-y-4 shadow-xs">
          <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Không thể tải dữ liệu Dashboard</h2>
            <p className="text-sm text-slate-500 mt-1">
              {error || 'Vui lòng kiểm tra kết nối máy chủ Backend (FastAPI) và thử lại.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition cursor-pointer"
          >
            <RefreshCw size={15} />
            Thử tải lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Header & Bộ lọc thời gian chung (Global Filter) */}
      <DashboardHeader
        dateRange={dateRange}
        setDateRange={setDateRange}
        isRefreshing={isRefreshing}
        onRefresh={handleRefresh}
        onExportReport={handleExportReport}
        onOpenEvaluationModal={() => setIsEvaluationModalOpen(true)}
      />

      {/* Hàng 1: 4 Thẻ KPI tổng quan */}
      <div className={isRefreshing ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
        <MetricCards
          kpis={analytics.kpis}
          dateRange={dateRange}
          formatPrice={formatDashboardPrice}
        />
      </div>

      {/* Hàng 2: Biểu đồ Tài chính (2/3) & Cơ cấu ngành hàng (1/3) */}
      <div className={isRefreshing ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
        <DashboardCharts
          revenueProfitSeries={analytics.revenue_profit_series}
          categoryRevenue={analytics.category_revenue}
          dateRange={dateRange}
          formatPrice={formatDashboardPrice}
        />
      </div>

      {/* Hàng 3: Top 10 Sản phẩm bán chạy (1/2) & Bảng Cảnh báo kho hàng 2 Tab (1/2) */}
      <div className={isRefreshing ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
        <TopProductsAndInventory
          topProducts={analytics.top_products}
          lowStockProducts={analytics.inventory_alerts.low_stock}
          slowMovingProducts={analytics.inventory_alerts.slow_moving}
          lowStockTotalCount={analytics.kpis.low_stock_count}
          slowMovingTotalCount={analytics.kpis.slow_moving_count}
          formatPrice={formatDashboardPrice}
        />
      </div>

      {/* Hàng 4: Phễu chuyển đổi hành vi khách hàng (Conversion Funnel) */}
      <div className={isRefreshing ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
        <ConversionFunnelSection
          funnel={analytics.conversion_funnel}
          dateRange={dateRange}
          onOpenEvaluationModal={() => setIsEvaluationModalOpen(true)}
        />
      </div>

      {/* Modal Phòng thí nghiệm Đánh giá NCF */}
      <AiEvaluationModal
        isOpen={isEvaluationModalOpen}
        onClose={() => setIsEvaluationModalOpen(false)}
        metricsData={evaluationMetrics}
        onExportReport={handleExportNcfReport}
      />
    </div>
  );
}
