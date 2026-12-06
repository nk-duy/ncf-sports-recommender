from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from math import isfinite
from typing import Literal

from app.models.product import Product
from app.models.voucher import Voucher

SHIPPING_OPTIONS = {
    "vnexpress": ("VNExpress Tiêu chuẩn", 30_000),
    "fast": ("Giao Hàng Nhanh", 35_000),
    "express": ("Hỏa Tốc 24H", 60_000),
}
SHIPPING_DISCOUNT_THRESHOLD = 500_000
SHIPPING_DISCOUNT = 30_000


def shipping_fee(option_id: str, subtotal: int) -> int:
    fee = SHIPPING_OPTIONS[option_id][1]
    return max(0, fee - SHIPPING_DISCOUNT) if subtotal >= SHIPPING_DISCOUNT_THRESHOLD else fee


def as_utc(value: datetime) -> datetime:
    # BSON mặc định trả về ngày giờ UTC không có múi giờ đi kèm.
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


def voucher_availability(
    voucher: Voucher | None, now: datetime
) -> Literal["inactive", "upcoming", "expired", "exhausted", "invalid"] | None:
    if voucher is None or not voucher.is_active:
        return "inactive"
    if voucher.valid_from and now < as_utc(voucher.valid_from):
        return "upcoming"
    if voucher.valid_until and now > as_utc(voucher.valid_until):
        return "expired"
    if voucher.usage_limit is not None and voucher.used_count >= voucher.usage_limit:
        return "exhausted"
    if voucher.discount_type not in ("fixed", "percent", "freeship"):
        return "invalid"
    if not isfinite(voucher.discount_value) or voucher.discount_value < 0:
        return "invalid"
    if voucher.discount_type != "freeship" and voucher.discount_value == 0:
        return "invalid"
    cap = voucher.max_discount
    if cap is not None and (not isfinite(cap) or cap < 0 or (cap == 0 and voucher.discount_type != "fixed")):
        return "invalid"
    return None


def active_discount_percent(product: Product, now: datetime) -> int:
    percent = product.discount_percent or 0
    if not 0 < percent < 100:
        return 0
    if product.discount_start_date and now < as_utc(product.discount_start_date):
        return 0
    if product.discount_end_date and now >= as_utc(product.discount_end_date):
        return 0
    return percent


def round_vnd(amount: Decimal) -> int:
    return int(amount.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def discounted_vnd(price: Decimal, percent: int) -> int:
    return round_vnd(price * Decimal(100 - percent) / 100)
