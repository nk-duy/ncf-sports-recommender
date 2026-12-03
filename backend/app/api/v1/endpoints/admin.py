import logging
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_admin_user
from app.models.user import User
from app.schemas.admin import (
    DashboardAnalyticsResponse,
    DashboardRange,
    DashboardStatsResponse,
)
from app.services.admin_service import admin_service
from app.services.recommendation_service import recommendation_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/dashboard-stats", response_model=DashboardStatsResponse)
async def get_dashboard_stats(
    current_admin: User = Depends(get_current_admin_user),
) -> Dict[str, Any]:
    """Lấy các chỉ số thống kê nhanh cho trang quản trị (Dashboard)."""
    try:
        return await admin_service.get_dashboard_stats()
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed to fetch dashboard stats for admin %s: %s", current_admin.email, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Không thể tải dữ liệu thống kê tổng quan Dashboard.",
        ) from exc


@router.get("/dashboard-analytics", response_model=DashboardAnalyticsResponse)
async def get_dashboard_analytics(
    range: DashboardRange = Query(
        "30d",
        description="Khoảng thời gian thống kê: 7d (7 ngày qua), 30d (30 ngày qua), 12m (12 tháng qua), all (Tất cả)",
    ),
    current_admin: User = Depends(get_current_admin_user),
) -> Dict[str, Any]:
    """Lấy toàn bộ dữ liệu thống kê chiến lược cho Admin Dashboard bằng MongoDB Aggregation Pipeline."""
    try:
        return await admin_service.get_dashboard_analytics(time_range=range)
    except HTTPException:
        raise
    except Exception as exc:
        logger.error(
            "Failed to fetch dashboard analytics (range=%s) for admin %s: %s",
            range,
            current_admin.email,
            exc,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Không thể tổng hợp dữ liệu phân tích Dashboard.",
        ) from exc


@router.get("/evaluation-metrics")
async def get_evaluation_metrics(
    current_admin: User = Depends(get_current_admin_user),
) -> Dict[str, Any]:
    """Lấy toàn bộ số liệu thực nghiệm khoa học NCF (AI Evaluation Lab) từ training_metrics.json."""
    try:
        return recommendation_service.get_evaluation_metrics()
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Failed to read NCF evaluation metrics for admin %s: %s", current_admin.email, exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Không thể đọc dữ liệu đánh giá mô hình NCF.",
        ) from exc
