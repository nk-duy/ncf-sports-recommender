from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from app.core.cache import cache_response, fast_cache
from app.repositories.admin_repository import admin_repository
from app.services.admin_analytics_helpers import (
    VALID_RANGES,
    VN_TZ,
    build_category_revenue,
    build_conversion_funnel,
    build_low_stock_items,
    build_revenue_profit_series,
    build_slow_moving_items,
    build_top_products,
    resolve_time_window,
)


class AdminService:
    """Service điều phối nghiệp vụ thống kê & phân tích chiến lược cho Admin Dashboard."""

    @staticmethod
    @cache_response(ttl=300, prefix="dashboard_stats:summary")
    async def get_dashboard_stats() -> Dict[str, Any]:
        """Thống kê tổng quan nhanh (MongoDB Aggregation qua AdminRepository & Cache 5 phút)."""
        total_users, total_products, summary = await admin_repository.fetch_quick_summary()
        return {
            "total_users": total_users,
            "total_products": total_products,
            "total_orders": int(summary.get("total_orders", 0)),
            "total_revenue": float(summary.get("total_revenue", 0.0)),
            "pending_orders": int(summary.get("pending_orders", 0)),
        }

    @staticmethod
    @cache_response(ttl=60, prefix="dashboard_stats:analytics")
    async def get_dashboard_analytics(time_range: str = "30d") -> Dict[str, Any]:
        """
        Tổng hợp dữ liệu phân tích chiến lược toàn diện cho Admin Dashboard:
        KPI tài chính/đơn hàng, chuỗi Doanh thu & Lợi nhuận gộp, cơ cấu bộ môn,
        Top 10 bán chạy, cảnh báo kho (sắp hết / bán chậm 30 ngày) và phễu chuyển đổi.
        """
        safe_range = time_range if time_range in VALID_RANGES else "30d"
        start_utc, prev_start_utc, prev_end_utc, granularity = resolve_time_window(safe_range)
        date_format = "%Y-%m-%d" if granularity == "day" else "%Y-%m"
        thirty_days_ago_utc = (
            (datetime.now(VN_TZ) - timedelta(days=30)).astimezone(timezone.utc).replace(tzinfo=None)
        )

        raw = await admin_repository.fetch_analytics_datasets(
            start_utc=start_utc,
            prev_start_utc=prev_start_utc,
            prev_end_utc=prev_end_utc,
            thirty_days_ago_utc=thirty_days_ago_utc,
            date_format=date_format,
        )

        # Truy vấn sản phẩm bán chậm / tồn kho cao (tồn >= 10, bán <= 2 trong 30 ngày)
        sold_30d_map: Dict[str, int] = {
            str(row["_id"]): int(row.get("sold_30d", 0))
            for row in raw["sold_30d_res"]
            if row.get("_id")
        }
        fast_moving_pids = [pid for pid, qty in sold_30d_map.items() if qty > 2]
        slow_candidates = await admin_repository.fetch_slow_moving_candidates(
            fast_moving_pids=fast_moving_pids,
            limit=60,
        )
        slow_moving_items, slow_moving_total = build_slow_moving_items(slow_candidates, sold_30d_map)

        # Tổng hợp KPI đơn hàng & doanh thu
        order_facet = raw["order_kpi_res"][0] if raw["order_kpi_res"] else {}
        order_summary = (order_facet.get("summary") or [{}])[0]
        total_orders = int(order_summary.get("total_orders", 0))
        valid_orders = int(order_summary.get("valid_orders", 0))
        cancelled_orders = int(order_summary.get("cancelled_orders", 0))
        pending_orders = int(order_summary.get("pending_orders", 0))
        total_revenue = round(float(order_summary.get("total_revenue", 0.0)))
        cancel_rate_percent = (
            round((cancelled_orders / total_orders) * 100.0, 1) if total_orders > 0 else 0.0
        )

        prev_summary = raw["prev_kpi_res"][0] if raw["prev_kpi_res"] else {}
        prev_revenue = float(prev_summary.get("prev_revenue", 0.0))
        revenue_growth_percent: Optional[float] = (
            round(((total_revenue - prev_revenue) / prev_revenue) * 100.0, 1)
            if safe_range != "all" and prev_revenue > 0
            else None
        )

        # Tổng hợp lợi nhuận gộp & biên lợi nhuận
        finance_facet = raw["items_finance_res"][0] if raw["items_finance_res"] else {}
        finance_totals = (finance_facet.get("totals") or [{}])[0]
        items_revenue = float(finance_totals.get("items_revenue", 0.0))
        gross_profit = round(float(finance_totals.get("gross_profit", 0.0)))
        fallback_items_count = int(finance_totals.get("fallback_items_count", 0))
        margin_base = total_revenue if total_revenue > 0 else items_revenue
        gross_margin_percent = (
            round((gross_profit / margin_base) * 100.0, 1) if margin_base > 0 else 0.0
        )

        # Cảnh báo tồn kho thấp
        low_stock_facet = raw["low_stock_res"][0] if raw["low_stock_res"] else {}
        low_stock_counts = (low_stock_facet.get("counts") or [{}])[0]
        low_stock_items = build_low_stock_items(low_stock_facet.get("items") or [])

        # Xây dựng các chuỗi biểu đồ & phễu chuyển đổi
        revenue_profit_series = build_revenue_profit_series(
            safe_range=safe_range,
            revenue_by_bucket=order_facet.get("revenue_by_bucket") or [],
            profit_by_bucket=finance_facet.get("profit_by_bucket") or [],
        )
        category_revenue = build_category_revenue(finance_facet.get("category_revenue") or [])
        top_products = build_top_products(finance_facet.get("top_products") or [])
        conversion_funnel = build_conversion_funnel(
            funnel_res=raw["funnel_res"],
            total_interactions_all=raw["total_interactions_all"],
            valid_orders=valid_orders,
        )

        return {
            "range": safe_range,
            "granularity": granularity,
            "generated_at": datetime.now(VN_TZ).isoformat(),
            "kpis": {
                "total_revenue": total_revenue,
                "revenue_growth_percent": revenue_growth_percent,
                "gross_profit": gross_profit,
                "gross_margin_percent": gross_margin_percent,
                "used_fallback_cost_items": fallback_items_count,
                "total_orders": total_orders,
                "valid_orders": valid_orders,
                "cancelled_orders": cancelled_orders,
                "cancel_rate_percent": cancel_rate_percent,
                "pending_orders": pending_orders,
                "aov": round(total_revenue / valid_orders) if valid_orders > 0 else 0,
                "low_stock_count": int(low_stock_counts.get("low_stock_total", 0)),
                "out_of_stock_count": int(low_stock_counts.get("out_of_stock_total", 0)),
                "critical_stock_count": int(low_stock_counts.get("critical_stock_total", 0)),
                "slow_moving_count": slow_moving_total,
                "total_active_products": raw["total_active_products"],
                "total_users": raw["total_users"],
            },
            "revenue_profit_series": revenue_profit_series,
            "category_revenue": category_revenue,
            "top_products": top_products,
            "inventory_alerts": {
                "low_stock": low_stock_items,
                "slow_moving": slow_moving_items,
            },
            "conversion_funnel": conversion_funnel,
        }

    @staticmethod
    async def invalidate_dashboard_cache() -> None:
        """Xóa cache thống kê dashboard khi có đơn hàng mới hoặc cập nhật trạng thái."""
        await fast_cache.invalidate_prefix("dashboard_stats:")


admin_service = AdminService()
