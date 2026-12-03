import logging
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Body, Depends, Query, Request

from app.api.deps import get_current_admin_user, get_current_user_optional
from app.core.limiter import limiter
from app.models.user import User
from app.schemas.product import ProductResponse
from app.schemas.recommendation import (
    LatentRadarItem,
    LogImpressionRequest,
    LogImpressionResponse,
    TrackClickRequest,
)
from app.services.product_service import ProductService
from app.services.recommendation_service import recommendation_service

logger = logging.getLogger(__name__)
router = APIRouter()


def _enforce_product_discounts(products: List[Any]) -> List[Any]:
    """Chuẩn hóa trạng thái hết hạn khuyến mãi cho danh sách sản phẩm trả về."""
    for product in products:
        ProductService._enforce_discount(product)
    return products


@router.get("/", response_model=List[ProductResponse])
async def get_recommendations(
    top_k: int = Query(8, ge=1, le=100, description="Số lượng gợi ý"),
    current_product_id: Optional[str] = Query(None, description="ID sản phẩm hiện tại đang xem"),
    sport_type: Optional[str] = Query(None, description="Môn thể thao của sản phẩm đang xem"),
    w_ncf: float = Query(1.0, ge=0.0, le=2.0, description="Hệ số trọng số hành vi NeuMF 32D"),
    w_visual: float = Query(0.35, ge=0.0, le=2.0, description="Hệ số trọng số thị giác 512D"),
    w_context: float = Query(1.0, ge=0.0, le=2.0, description="Hệ số trọng số ngữ cảnh bộ môn"),
    discovery_mode: bool = Query(False, description="Chế độ Khám phá Liên bộ môn chống Filter Bubble"),
    current_user: Optional[User] = Depends(get_current_user_optional),
) -> List[Any]:
    """Lấy danh sách sản phẩm gợi ý cá nhân hóa dựa trên NCF Model & Visual 512D Fusion."""
    try:
        user_id_str = str(current_user.id) if current_user else ""
        products = await recommendation_service.get_recommendations_for_user(
            user_id=user_id_str,
            top_k=top_k,
            current_product_id=current_product_id,
            sport_type=sport_type,
            w_ncf=w_ncf,
            w_visual=w_visual,
            w_context=w_context,
            discovery_mode=discovery_mode,
        )
        return _enforce_product_discounts(products)
    except Exception as exc:
        logger.error(f"[Recommendation Error] Failed to generate recommendations: {exc}", exc_info=True)
        try:
            fallback_products = await recommendation_service._get_popular_fallback(
                top_k=top_k,
                exclude_ids=[current_product_id] if current_product_id else [],
            )
            return _enforce_product_discounts(fallback_products)
        except Exception as fb_exc:
            logger.error(f"[Recommendation Fallback Error]: {fb_exc}")
            return []


@router.get("/latent-radar", response_model=List[LatentRadarItem])
async def get_latent_radar(
    user_id: Optional[str] = Query(None, description="ID người dùng tùy chọn"),
    w_ncf: float = Query(1.0, ge=0.0, le=2.0, description="Hệ số trọng số hành vi NCF 32D"),
    w_visual: float = Query(0.35, ge=0.0, le=2.0, description="Hệ số trọng số thị giác 512D"),
    current_user: Optional[User] = Depends(get_current_user_optional),
) -> List[Dict[str, Any]]:
    """Tính điểm tương thích tiềm ẩn 8 bộ môn thể thao phục vụ Biểu đồ Radar."""
    try:
        resolved_uid = user_id or (str(current_user.id) if current_user else "")
        return await recommendation_service.get_latent_radar_affinities(
            user_id=resolved_uid,
            w_ncf=w_ncf,
            w_visual=w_visual,
        )
    except Exception as exc:
        logger.error(f"[Latent Radar Error]: {exc}", exc_info=True)
        return []


@router.post("/cross-sell", response_model=List[ProductResponse])
async def get_cross_sell(
    cart_item_ids: List[str] = Body(..., description="Danh sách ID sản phẩm trong giỏ hàng"),
    top_k: int = Query(3, ge=1, le=10),
) -> List[Any]:
    """Lấy danh sách gợi ý bán chéo dựa trên giỏ hàng hiện tại (Sử dụng Item Embeddings)."""
    try:
        products = await recommendation_service.get_cross_sell_recommendations(cart_item_ids, top_k)
        return _enforce_product_discounts(products)
    except Exception as exc:
        logger.error(f"[Cross-sell Error]: {exc}", exc_info=True)
        try:
            fallback = await recommendation_service._get_fallback_cross_sell(cart_item_ids, top_k)
            return _enforce_product_discounts(fallback)
        except Exception:
            return []


@router.get("/model-info")
async def get_ai_model_info() -> Dict[str, Any]:
    """Lấy thông tin trạng thái mô hình AI (NCF Model)."""
    return recommendation_service.get_model_info()


@router.get("/evaluation-metrics")
async def get_ai_evaluation_metrics() -> Dict[str, Any]:
    """Lấy số liệu thực nghiệm khoa học, siêu tham số, lịch sử epochs và benchmark cho AI Evaluation Lab."""
    return recommendation_service.get_evaluation_metrics()


@router.get("/training-status")
async def get_ai_training_status() -> Dict[str, Any]:
    """Lấy tiến độ huấn luyện NCF thời gian thực cho Admin Dashboard (Progress, Epoch, Loss)."""
    return recommendation_service.get_training_status()


@router.post("/retrain")
@limiter.limit("5/minute")
async def retrain_ai_model(
    request: Request,
    current_admin: User = Depends(get_current_admin_user),
) -> Dict[str, Any]:
    """Kích hoạt huấn luyện lại mô hình NCF ngầm (Dành riêng cho Quản trị viên)."""
    return await recommendation_service.start_background_training()


@router.post("/log-impression", response_model=LogImpressionResponse)
async def log_recommendation_impression(
    payload: LogImpressionRequest = Body(..., description="Payload ghi nhận lượt hiển thị gợi ý"),
    current_user: Optional[User] = Depends(get_current_user_optional),
) -> Dict[str, str]:
    """Ghi nhận lượt hiển thị của danh sách sản phẩm gợi ý (Impressions Tracking)."""
    source = payload.source or payload.placement or "homepage"
    user_id = str(current_user.id) if current_user else payload.user_id
    impression_id = await recommendation_service.log_impression(
        recommended_product_ids=payload.recommended_product_ids,
        source=source,
        user_id=user_id,
    )
    return {"impression_id": impression_id, "status": "success"}


@router.post("/track-click")
async def track_recommendation_click(
    payload: TrackClickRequest = Body(..., description="Payload ghi nhận lượt click vào sản phẩm gợi ý"),
    current_user: Optional[User] = Depends(get_current_user_optional),
) -> Dict[str, Any]:
    """Ghi nhận khi khách hàng nhấp chuột vào một sản phẩm nằm trong danh sách gợi ý."""
    try:
        user_id = str(current_user.id) if current_user else payload.user_id
        return await recommendation_service.track_click(
            impression_id=payload.impression_id,
            product_id=payload.product_id,
            user_id=user_id,
        )
    except Exception as exc:
        logger.error(f"[Track Click Error]: {exc}")
        return {"status": "error", "message": "Không thể ghi nhận lượt click"}


@router.get("/metrics")
async def get_ai_metrics() -> Dict[str, Any]:
    """Thống kê chỉ số thực tế trực tuyến (Online CTR) và chỉ số học thuật (Offline HR@10, NDCG@10) của NCF."""
    return await recommendation_service.get_online_metrics()
