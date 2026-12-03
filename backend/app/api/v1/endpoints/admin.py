from typing import Literal
from fastapi import APIRouter, Depends, Query
from app.services.admin_service import admin_service
from app.services.recommendation_service import recommendation_service
from app.api.deps import get_current_admin_user
from app.models.user import User

router = APIRouter()

@router.get("/dashboard-stats")
async def get_dashboard_stats(current_admin: User = Depends(get_current_admin_user)):
    """Lấy các chỉ số thống kê nhanh cho trang quản trị (Dashboard)"""
    stats = await admin_service.get_dashboard_stats()
    return stats

@router.get("/dashboard-analytics")
async def get_dashboard_analytics(
    range: Literal["7d", "30d", "12m", "all"] = Query(
        "30d",
        description="Khoảng thời gian thống kê: 7d (7 ngày qua), 30d (30 ngày qua), 12m (12 tháng qua), all (Tất cả)"
    ),
    current_admin: User = Depends(get_current_admin_user),
):
    """Lấy toàn bộ dữ liệu thống kê chiến lược cho Admin Dashboard bằng MongoDB Aggregation Pipeline"""
    return await admin_service.get_dashboard_analytics(time_range=range)

@router.get("/evaluation-metrics")
async def get_evaluation_metrics(current_admin: User = Depends(get_current_admin_user)):
    """Lấy toàn bộ số liệu thực nghiệm khoa học NCF (AI Evaluation Lab) từ training_metrics.json"""
    return recommendation_service.get_evaluation_metrics()
