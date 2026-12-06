import hashlib
import hmac
import logging
import secrets
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, UUID4

from app.schemas.order import OrderCreate, OrderPaymentStatusUpdate, OrderPricingRequest, OrderQuote
from app.services.order_service import order_service
from app.api.deps import get_current_user_optional, get_current_active_user, get_current_admin_user
from app.models.user import User
from app.core.limiter import limiter
from app.core.config import settings

router = APIRouter()
logger = logging.getLogger(__name__)


class OrderStatusUpdate(BaseModel):
    status: Literal["pending", "confirmed", "shipping", "delivered", "completed", "cancelled", "rejected"]
    rejection_reason: Optional[str] = None
    tracking_code: Optional[str] = None
    carrier: Optional[str] = None


@router.post("/quote", response_model=OrderQuote)
@limiter.limit("60/minute")
async def quote_order(request: Request, order_data: OrderPricingRequest) -> OrderQuote:
    """Tính giá hiện tại cho giỏ hàng trước khi khách đặt đơn."""
    return await order_service.get_order_quote(order_data)


@router.post("/", response_model=dict)
@limiter.limit("15/minute")
async def create_order(
    request: Request,
    order_data: OrderCreate,
    current_user: Optional[User] = Depends(get_current_user_optional),
    idempotency_key: UUID4 | None = Header(default=None),
):
    """Tạo đơn hàng mới (Giới hạn 15 req/phút chống bot spam checkout)"""
    try:
        user_id = str(current_user.id) if current_user else None
        checkout_key = None
        guest_token = None
        if idempotency_key:
            checkout_key = hashlib.sha256(f"{user_id or 'guest'}:{idempotency_key}".encode()).hexdigest()
        if user_id is None:
            guest_token = (
                hmac.digest(settings.SECRET_KEY.encode(), f"guest-order:{checkout_key}".encode(), "sha256").hex()
                if checkout_key else secrets.token_urlsafe(32)
            )
        new_order = await order_service.create_order(
            order_data,
            user_id=user_id,
            guest_access_hash=hashlib.sha256(guest_token.encode()).hexdigest() if guest_token else None,
            checkout_key=checkout_key,
        )
        return {
            "status": "success",
            "order_id": str(new_order.id),
            "total_amount": new_order.total_amount,
            "payment_method": new_order.payment_method,
            "payment_reference": new_order.payment_reference,
            "guest_token": guest_token,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Failed to create order")
        raise HTTPException(status_code=500, detail="Không thể tạo đơn hàng.") from e


@router.get("/")
async def get_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=1000),
    search: Optional[str] = Query(None, description="Tìm theo mã đơn (ORD-...), tên khách, SĐT, mã vận đơn"),
    current_admin: User = Depends(get_current_admin_user)
):
    """Lấy danh sách tất cả đơn hàng (Quản trị viên) kèm tìm kiếm"""
    return await order_service.get_orders(skip=skip, limit=limit, search=search)


@router.get("/my-orders")
async def get_my_orders(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=1000),
    current_user: User = Depends(get_current_active_user)
):
    """Lấy lịch sử đơn hàng của người dùng hiện tại"""
    return await order_service.get_my_orders(user_id=str(current_user.id), skip=skip, limit=limit)


@router.get("/{order_id}")
async def get_order(
    order_id: str,
    current_user: Optional[User] = Depends(get_current_user_optional),
    x_order_token: str | None = Header(default=None, max_length=128),
):
    """Lấy chi tiết đơn hàng theo ID (hỗ trợ cả ObjectId và mã ORD-...) với kiểm tra phân quyền an toàn"""
    order = await order_service.get_order_by_id(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Đơn hàng không tồn tại hoặc mã đơn không hợp lệ")

    if current_user and current_user.role == "admin":
        return order

    # Đơn thành viên dùng phiên đăng nhập, đơn khách dùng mã truy cập riêng.
    if order.user_id:
        if current_user and str(current_user.id) == order.user_id:
            return order
    elif x_order_token and order.guest_access_hash and hmac.compare_digest(
        hashlib.sha256(x_order_token.encode()).hexdigest(), order.guest_access_hash
    ):
        return order

    raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng hoặc thiếu quyền truy cập.")


@router.put("/{order_id}/cancel")
async def cancel_my_order(
    order_id: str,
    current_user: User = Depends(get_current_active_user)
):
    """Hủy đơn hàng của khách hàng nếu còn ở trạng thái Chờ duyệt"""
    is_admin = current_user.role == "admin"
    order = await order_service.cancel_order(order_id, user_id=str(current_user.id), is_admin=is_admin)
    return {
        "status": "success",
        "order_id": str(order.id),
        "new_status": order.status,
        "rejection_reason": order.rejection_reason
    }


@router.put("/{order_id}/status")
async def update_order_status(
    order_id: str,
    status_update: OrderStatusUpdate,
    current_admin: User = Depends(get_current_admin_user)
):
    """Cập nhật trạng thái xử lý đơn hàng và mã vận đơn (Quản trị viên)"""
    order = await order_service.update_order_status(
        order_id,
        status_update.status,
        rejection_reason=status_update.rejection_reason,
        tracking_code=status_update.tracking_code,
        carrier=status_update.carrier
    )
    if not order:
        raise HTTPException(status_code=404, detail="Đơn hàng không tồn tại hoặc mã đơn không hợp lệ")

    return {
        "status": "success",
        "order_id": str(order.id),
        "new_status": order.status,
        "rejection_reason": order.rejection_reason,
        "tracking_code": order.tracking_code,
        "carrier": order.carrier
    }


@router.put("/{order_id}/payment-status")
async def update_payment_status(
    order_id: str,
    payment_update: OrderPaymentStatusUpdate,
    current_admin: User = Depends(get_current_admin_user)
):
    """Cập nhật trạng thái đối soát thanh toán (unpaid, paid, refunded) - Dành cho Quản trị viên"""
    order = await order_service.update_payment_status(
        order_id,
        payment_update.payment_status,
        transaction_id=payment_update.transaction_id,
        payment_note=payment_update.payment_note,
    )
    if not order:
        raise HTTPException(status_code=404, detail="Đơn hàng không tồn tại hoặc mã đơn không hợp lệ")

    return {
        "status": "success",
        "order_id": str(order.id),
        "payment_status": order.payment_status,
        "paid_at": order.paid_at,
        "payment_reference": order.payment_reference,
        "transaction_id": order.transaction_id,
        "payment_note": order.payment_note,
    }
