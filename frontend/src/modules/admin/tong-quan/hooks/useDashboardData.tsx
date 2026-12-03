'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { notifications } from '@mantine/notifications';
import { getAuthHeaders } from '@/shared/lib/authHeader';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { useAdminAuthStore } from '@/shared/store/adminAuthStore';
import type {
  DashboardAnalyticsResponse,
  DateRangeKey,
  EvaluationMetricsData,
} from '../types';

export function useDashboardData() {
  const [dateRange, setDateRange] = useState<DateRangeKey>('30d');
  const [analytics, setAnalytics] = useState<DashboardAnalyticsResponse | null>(null);
  const [evaluationMetrics, setEvaluationMetrics] = useState<EvaluationMetricsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedOnceRef = useRef<boolean>(false);

  const fetchAnalytics = useCallback(async (range: DateRangeKey) => {
    if (hasLoadedOnceRef.current) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const apiUrl = resolveApiBaseUrl();
      const authHeaders = getAuthHeaders();

      const res = await fetch(`${apiUrl}/admin/dashboard-analytics?range=${range}`, {
        headers: authHeaders,
      });

      if (res.status === 401) {
        useAdminAuthStore.getState().logout();
        notifications.show({
          title: 'Phiên đăng nhập hết hạn',
          message: 'Vui lòng đăng nhập lại tài khoản Quản trị viên để tiếp tục.',
          color: 'red',
        });
        window.location.href = `/dang-nhap?redirect=${encodeURIComponent(window.location.pathname)}`;
        return;
      }

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.detail || `Lỗi máy chủ (HTTP ${res.status})`);
      }

      const data = (await res.json()) as DashboardAnalyticsResponse;
      setAnalytics(data);
      hasLoadedOnceRef.current = true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải dữ liệu thống kê Dashboard';
      setError(message);
      notifications.show({
        title: 'Lỗi tải thống kê',
        message,
        color: 'red',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchAnalytics(dateRange);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [dateRange, fetchAnalytics]);

  useEffect(() => {
    let cancelled = false;
    const loadEvaluationMetrics = async () => {
      try {
        const apiUrl = resolveApiBaseUrl();
        const res = await fetch(`${apiUrl}/admin/evaluation-metrics`, {
          headers: getAuthHeaders(),
        });
        if (res.ok && !cancelled) {
          const data = (await res.json()) as EvaluationMetricsData;
          setEvaluationMetrics(data);
        }
      } catch {
        // Không làm gián đoạn dashboard nếu chưa có file training_metrics.json
      }
    };
    void loadEvaluationMetrics();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefresh = useCallback(() => {
    void fetchAnalytics(dateRange);
  }, [dateRange, fetchAnalytics]);

  return {
    dateRange,
    setDateRange,
    analytics,
    evaluationMetrics,
    isLoading,
    isRefreshing,
    error,
    handleRefresh,
  };
}
