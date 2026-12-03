import { notifications } from '@mantine/notifications';
import type { DashboardAnalyticsResponse, DateRangeKey, EvaluationMetricsData } from '../types';

export interface ExportOverviewReportParams {
  analytics: DashboardAnalyticsResponse;
  evaluationMetrics: EvaluationMetricsData | null;
}

const RANGE_LABELS: Record<DateRangeKey, string> = {
  '7d': '7 ngày qua',
  '30d': '30 ngày qua',
  '12m': '12 tháng qua',
  all: 'Tất cả thời gian',
};

const safeHtml = (text: string): string =>
  (text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function exportOverviewExcel({
  analytics,
  evaluationMetrics,
}: ExportOverviewReportParams): void {
  const { kpis, revenue_profit_series, category_revenue, top_products, conversion_funnel } =
    analytics;
  const timeRangeLabel = RANGE_LABELS[analytics.range] || '30 ngày qua';
  const exportTimeStr = new Date().toLocaleString('vi-VN');

  const totalSeriesRev = revenue_profit_series.reduce((sum, item) => sum + item.revenue, 0);
  const totalSeriesProfit = revenue_profit_series.reduce((sum, item) => sum + item.gross_profit, 0);
  const totalSeriesOrders = revenue_profit_series.reduce((sum, item) => sum + item.orders, 0);

  const excelTemplate = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta http-equiv="Content-Type" content="text/html; charset=utf-8" />
      <style>
        body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; }
        .header-title { font-size: 16pt; font-weight: bold; color: #1e3a8a; text-align: center; height: 42px; vertical-align: middle; }
        .meta-info { font-size: 10pt; color: #475569; font-style: italic; height: 24px; vertical-align: middle; text-align: center; }
        .section-title { font-size: 11.5pt; font-weight: bold; color: #1e40af; height: 30px; background-color: #eff6ff; vertical-align: middle; padding: 0 8px; }
        table { border-collapse: collapse; margin-bottom: 18px; }
        th { background-color: #1e40af; color: #ffffff; font-weight: bold; font-size: 10.5pt; border: 1px solid #cbd5e1; height: 30px; text-align: center; vertical-align: middle; white-space: nowrap; }
        td { border: 1px solid #cbd5e1; font-size: 10pt; height: 25px; padding: 4px 8px; vertical-align: middle; white-space: nowrap; }
        .text-left { text-align: left; }
        .text-center { text-align: center; }
        .currency { text-align: right; white-space: nowrap; }
        .bold { font-weight: bold; }
        .total-row { background-color: #f1f5f9; font-weight: bold; height: 28px; }
      </style>
    </head>
    <body>
      <table>
        <tr><td colspan="7" class="header-title">BÁO CÁO THỐNG KÊ KINH DOANH CHIẾN LƯỢC - KADY SPORTS</td></tr>
        <tr><td colspan="7" class="meta-info">Kỳ báo cáo: <strong>${timeRangeLabel}</strong> | Xuất lúc: <strong>${exportTimeStr}</strong></td></tr>
        <tr><td colspan="7" style="border:none; height: 10px;"></td></tr>
      </table>

      <!-- 1. KPI TỔNG QUAN -->
      <table>
        <tr><td colspan="4" class="section-title">1. CHỈ SỐ KPI TỔNG QUAN</td></tr>
        <tr>
          <th style="width: 60px;">STT</th>
          <th style="width: 280px;">Chỉ số đo lường</th>
          <th style="width: 220px;">Giá trị</th>
          <th style="width: 360px;">Chi tiết / Chỉ số phụ</th>
        </tr>
        <tr>
          <td class="text-center">1</td>
          <td class="text-left bold">Tổng Doanh Thu (Đơn hợp lệ)</td>
          <td class="currency bold" style="color: #1e40af;">${kpis.total_revenue.toLocaleString('vi-VN')} VNĐ</td>
          <td class="text-left">Đơn TB (AOV): ${kpis.aov.toLocaleString('vi-VN')} VNĐ</td>
        </tr>
        <tr>
          <td class="text-center">2</td>
          <td class="text-left bold">Tổng Lợi Nhuận Gộp</td>
          <td class="currency bold" style="color: #059669;">${kpis.gross_profit.toLocaleString('vi-VN')} VNĐ</td>
          <td class="text-left">Tỷ suất lợi nhuận gộp: ${kpis.gross_margin_percent}%</td>
        </tr>
        <tr>
          <td class="text-center">3</td>
          <td class="text-left bold">Tổng Đơn Hàng</td>
          <td class="text-center bold">${kpis.total_orders.toLocaleString('vi-VN')} đơn</td>
          <td class="text-left">Hợp lệ: ${kpis.valid_orders} | Tỷ lệ hủy: ${kpis.cancel_rate_percent}% | Chờ duyệt: ${kpis.pending_orders}</td>
        </tr>
        <tr>
          <td class="text-center">4</td>
          <td class="text-left bold">Cảnh Báo Kho Hàng (&lt; 10 SP)</td>
          <td class="text-center bold" style="color: #dc2626;">${kpis.low_stock_count} sản phẩm</td>
          <td class="text-left">Hết hàng: ${kpis.out_of_stock_count} | Bán chậm 30 ngày: ${kpis.slow_moving_count}</td>
        </tr>
      </table>

      <!-- 2. DOANH THU & LỢI NHUẬN GỘP THEO THỜI GIAN -->
      <table>
        <tr><td colspan="6" class="section-title">2. DOANH THU &amp; LỢI NHUẬN GỘP THEO THỜI GIAN</td></tr>
        <tr>
          <th>STT</th>
          <th>Mốc thời gian</th>
          <th>Số đơn hợp lệ</th>
          <th>Doanh thu (VNĐ)</th>
          <th>Lợi nhuận gộp (VNĐ)</th>
          <th>Biên lợi nhuận (%)</th>
        </tr>
        ${revenue_profit_series
          .map(
            (row, idx) => `
          <tr>
            <td class="text-center">${idx + 1}</td>
            <td class="text-center bold">${safeHtml(row.label)}</td>
            <td class="text-center">${row.orders}</td>
            <td class="currency">${row.revenue.toLocaleString('vi-VN')} VNĐ</td>
            <td class="currency" style="color: #059669;">${row.gross_profit.toLocaleString('vi-VN')} VNĐ</td>
            <td class="text-center">${row.margin_percent}%</td>
          </tr>
        `
          )
          .join('')}
        <tr class="total-row">
          <td colspan="2" class="text-center">TỔNG CỘNG</td>
          <td class="text-center">${totalSeriesOrders}</td>
          <td class="currency">${totalSeriesRev.toLocaleString('vi-VN')} VNĐ</td>
          <td class="currency">${totalSeriesProfit.toLocaleString('vi-VN')} VNĐ</td>
          <td class="text-center">${kpis.gross_margin_percent}%</td>
        </tr>
      </table>

      <!-- 3. CƠ CẤU DOANH THU THEO DANH MỤC THỂ THAO -->
      <table>
        <tr><td colspan="5" class="section-title">3. CƠ CẤU DOANH THU THEO NGÀNH HÀNG THỂ THAO</td></tr>
        <tr>
          <th>STT</th>
          <th>Danh mục thể thao</th>
          <th>Số lượng bán</th>
          <th>Doanh thu (VNĐ)</th>
          <th>Tỷ trọng (%)</th>
        </tr>
        ${category_revenue
          .map(
            (cat, idx) => `
          <tr>
            <td class="text-center">${idx + 1}</td>
            <td class="text-left bold">${safeHtml(cat.name)}</td>
            <td class="text-center">${cat.quantity_sold}</td>
            <td class="currency">${cat.revenue.toLocaleString('vi-VN')} VNĐ</td>
            <td class="text-center bold">${cat.share_percent}%</td>
          </tr>
        `
          )
          .join('')}
      </table>

      <!-- 4. TOP 10 SẢN PHẨM BÁN CHẠY NHẤT -->
      <table>
        <tr><td colspan="7" class="section-title">4. TOP 10 SẢN PHẨM BÁN CHẠY NHẤT</td></tr>
        <tr>
          <th>Hạng</th>
          <th>Mã SKU</th>
          <th>Tên sản phẩm</th>
          <th>Môn thể thao</th>
          <th>Số lượng bán</th>
          <th>Doanh thu (VNĐ)</th>
          <th>Lợi nhuận gộp (VNĐ)</th>
        </tr>
        ${top_products
          .map(
            (p) => `
          <tr>
            <td class="text-center bold">#${p.rank}</td>
            <td class="text-center">${safeHtml(p.product_id)}</td>
            <td class="text-left bold">${safeHtml(p.name)}</td>
            <td class="text-center">${safeHtml(p.sport_type)}</td>
            <td class="text-center bold">${p.quantity_sold}</td>
            <td class="currency">${p.revenue.toLocaleString('vi-VN')} VNĐ</td>
            <td class="currency" style="color: #059669;">${p.gross_profit.toLocaleString('vi-VN')} VNĐ</td>
          </tr>
        `
          )
          .join('')}
      </table>

      <!-- 5. PHỄU CHUYỂN ĐỔI HÀNH VI KHÁCH HÀNG & AI NCF -->
      <table>
        <tr><td colspan="5" class="section-title">5. PHỄU CHUYỂN ĐỔI HÀNH VI KHÁCH HÀNG (INTERACTIONS &amp; ORDERS)</td></tr>
        <tr>
          <th>Bước</th>
          <th>Giai đoạn hành vi</th>
          <th>Số lượng</th>
          <th>Chuyển đổi bước trước (%)</th>
          <th>Ghi chú chi tiết</th>
        </tr>
        ${conversion_funnel.steps
          .map(
            (st, idx) => `
          <tr>
            <td class="text-center bold">${idx + 1}</td>
            <td class="text-left bold">${safeHtml(st.label)}</td>
            <td class="text-center bold">${st.count.toLocaleString('vi-VN')}</td>
            <td class="text-center">${st.conversion_from_prev}%</td>
            <td class="text-left">${safeHtml(st.detail)}</td>
          </tr>
        `
          )
          .join('')}
        ${
          evaluationMetrics?.evaluation_metrics
            ? `
        <tr>
          <td class="text-center bold">AI</td>
          <td class="text-left bold">Hiệu năng mô hình gợi ý NCF</td>
          <td class="text-center">HR@8: ${evaluationMetrics.evaluation_metrics.hr_at_8}%</td>
          <td class="text-center">NDCG@8: ${evaluationMetrics.evaluation_metrics.ndcg_at_8}</td>
          <td class="text-left">Tổng tương tác tích lũy: ${conversion_funnel.total_interactions_all_time.toLocaleString('vi-VN')}</td>
        </tr>`
            : ''
        }
      </table>
    </body>
    </html>
  `;

  const blob = new Blob([excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateFormatted = new Date().toISOString().split('T')[0];
  link.setAttribute('href', url);
  link.setAttribute('download', `BaoCao_ThongKe_KADY_${analytics.range}_${dateFormatted}.xls`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  notifications.show({
    title: 'Xuất báo cáo thành công',
    message: `Đã tải xuống báo cáo thống kê kỳ "${timeRangeLabel}".`,
    color: 'teal',
  });
}
