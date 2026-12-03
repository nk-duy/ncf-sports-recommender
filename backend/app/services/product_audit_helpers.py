from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.models.product import Product, ProductEditLog, VN_TZ
from app.models.user import User

TRACKED_AUDIT_FIELDS: Tuple[str, ...] = (
    "name",
    "price",
    "import_price",
    "stock",
    "brand",
    "sport_type",
    "product_type",
    "gender",
    "discount_percent",
    "discount_end_date",
    "is_active",
    "is_hidden",
    "is_deleted",
    "sizes",
    "colors",
    "category",
    "description",
    "image_url",
)

FORBIDDEN_CLIENT_AUDIT_KEYS: Tuple[str, ...] = (
    "updated_by",
    "updated_at",
    "edit_history",
    "created_at",
)

STATUS_ONLY_FIELDS = {"is_active", "is_hidden", "is_deleted"}


def enforce_discount_expiry(product: Product) -> Product:
    """Đưa discount_percent về 0 nếu khuyến mãi đã quá hạn."""
    if product.discount_percent and product.discount_percent > 0 and product.discount_end_date:
        end_dt = product.discount_end_date
        if end_dt.tzinfo is None:
            end_dt = end_dt.replace(tzinfo=timezone.utc)
        if end_dt < datetime.now(timezone.utc):
            product.discount_percent = 0
    return product


def format_admin_actor(admin_user: Optional[User]) -> Tuple[str, Optional[str], Optional[str]]:
    """Trích xuất danh tính quản trị viên từ đối tượng User đã xác thực qua JWT."""
    if not admin_user:
        return "Hệ thống", None, None
    full_name = (admin_user.full_name or "").strip()
    username = (admin_user.username or "").strip()
    email = (admin_user.email or "").strip()
    actor_label = full_name or username or email or "Quản trị viên"
    actor_id = str(admin_user.id) if getattr(admin_user, "id", None) else None
    return actor_label, actor_id, email or None


def normalize_for_compare(value: Any) -> Any:
    """Chuẩn hóa giá trị để so sánh chính xác, tránh ghi log giả khi dữ liệu không thay đổi."""
    if value is None or isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return round(float(value), 2)
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).replace(microsecond=0).isoformat()
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned if cleaned else None
    if isinstance(value, list):
        return [normalize_for_compare(v) for v in value]
    if hasattr(value, "model_dump"):
        return value.model_dump()
    if hasattr(value, "dict"):
        return value.dict()
    return value


def serialize_change_value(value: Any) -> Any:
    """Chuẩn hóa giá trị lưu trong trường changes của edit_history (JSON-safe)."""
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(VN_TZ).isoformat()
    if isinstance(value, list):
        return [serialize_change_value(v) for v in value]
    if isinstance(value, dict):
        return {str(k): serialize_change_value(v) for k, v in value.items()}
    if hasattr(value, "model_dump"):
        return serialize_change_value(value.model_dump())
    return str(value)


def collect_product_changes(
    product: Product,
    update_data: Dict[str, Any],
) -> Dict[str, Dict[str, Any]]:
    """So sánh dữ liệu hiện tại với payload cập nhật và trả về từ điển thay đổi thực sự."""
    changes: Dict[str, Dict[str, Any]] = {}
    for field in TRACKED_AUDIT_FIELDS:
        if field not in update_data:
            continue
        old_val = getattr(product, field, None)
        new_val = update_data[field]
        if normalize_for_compare(old_val) != normalize_for_compare(new_val):
            changes[field] = {
                "old": serialize_change_value(old_val),
                "new": serialize_change_value(new_val),
            }

    if "variants" in update_data:
        old_vars = getattr(product, "variants", None) or []
        new_vars = update_data["variants"] or []
        if normalize_for_compare(old_vars) != normalize_for_compare(new_vars):
            changes["variants"] = {
                "old": f"{len(old_vars)} phân loại",
                "new": f"{len(new_vars)} phân loại",
            }
    return changes


def build_edit_log(
    actor_label: str,
    actor_id: Optional[str],
    actor_email: Optional[str],
    edited_at: datetime,
    action: str,
    changes: Dict[str, Dict[str, Any]],
) -> ProductEditLog:
    """Khởi tạo bản ghi lịch sử chỉnh sửa sản phẩm chuẩn hóa."""
    return ProductEditLog(
        edited_by=actor_label,
        edited_by_id=actor_id,
        edited_by_email=actor_email,
        edited_at=edited_at,
        action=action,
        changes=changes,
    )


def sort_edit_history_desc(history: List[ProductEditLog]) -> List[ProductEditLog]:
    """Sắp xếp danh sách lịch sử chỉnh sửa mới nhất lên đầu."""
    sorted_list = list(history)
    sorted_list.sort(
        key=lambda item: (
            item.edited_at.replace(tzinfo=timezone.utc)
            if item.edited_at and item.edited_at.tzinfo is None
            else (item.edited_at or datetime.min.replace(tzinfo=timezone.utc))
        ),
        reverse=True,
    )
    return sorted_list


def sum_variant_stocks(variants: List[Any]) -> int:
    """Tính tổng tồn kho từ danh sách biến thể (hỗ trợ cả dict lẫn Pydantic model)."""
    total = 0
    for variant in variants:
        if not variant:
            continue
        raw_stock = variant.get("stock", 0) if isinstance(variant, dict) else (variant.stock or 0)
        total += max(0, int(raw_stock or 0))
    return total

