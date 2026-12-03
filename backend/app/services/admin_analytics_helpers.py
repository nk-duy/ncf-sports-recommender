from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

VN_TZ = timezone(timedelta(hours=7))

VALID_RANGES = {"7d", "30d", "12m", "all"}

SPORT_NAME_NORMALIZATION: Dict[str, str] = {
    "đa dụng": "Gym & Fitness",
    "gym": "Gym & Fitness",
    "gym & đa dụng": "Gym & Fitness",
    "bóng đá": "Đá bóng",
    "football": "Đá bóng",
    "soccer": "Đá bóng",
    "dã ngoại / cắm trại": "Dã ngoại",
}


def normalize_sport_name(raw_name: Optional[str]) -> str:
    """Chuẩn hóa tên bộ môn thể thao (gộp các biến thể như Bóng đá/Đá bóng, Đa dụng/Gym)."""
    cleaned = (raw_name or "").strip()
    if not cleaned:
        return "Thể thao khác"
    return SPORT_NAME_NORMALIZATION.get(cleaned.lower(), cleaned)


def resolve_time_window(
    time_range: str,
) -> Tuple[Optional[datetime], Optional[datetime], Optional[datetime], str]:
    """
    Tính cửa sổ thời gian (UTC naive khớp BSON Date MongoDB) theo múi giờ Việt Nam (UTC+7).
    Trả về: (start_utc, prev_start_utc, prev_end_utc, granularity ['day' | 'month']).
    """
    now_vn = datetime.now(VN_TZ)
    today_start_vn = now_vn.replace(hour=0, minute=0, second=0, microsecond=0)

    if time_range == "7d":
        start_vn = today_start_vn - timedelta(days=6)
        prev_start_vn = start_vn - timedelta(days=7)
        return (
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            prev_start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            "day",
        )

    if time_range == "30d":
        start_vn = today_start_vn - timedelta(days=29)
        prev_start_vn = start_vn - timedelta(days=30)
        return (
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            prev_start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            "day",
        )

    if time_range == "12m":
        month_index = now_vn.year * 12 + (now_vn.month - 1) - 11
        start_year, start_month = divmod(month_index, 12)
        start_vn = now_vn.replace(
            year=start_year,
            month=start_month + 1,
            day=1,
            hour=0,
            minute=0,
            second=0,
            microsecond=0,
        )
        prev_month_index = month_index - 12
        prev_year, prev_month = divmod(prev_month_index, 12)
        prev_start_vn = now_vn.replace(
            year=prev_year,
            month=prev_month + 1,
            day=1,
            hour=0,
            minute=0,
            second=0,
            microsecond=0,
        )
        return (
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            prev_start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            "month",
        )

    return None, None, None, "month"


def build_time_buckets(time_range: str, existing_keys: List[str]) -> List[Tuple[str, str]]:
    """Sinh đầy đủ các mốc thời gian liên tục (key, label) để biểu đồ không bị đứt đoạn."""
    now_vn = datetime.now(VN_TZ)
    today_vn = now_vn.replace(hour=0, minute=0, second=0, microsecond=0)

    if time_range == "7d":
        return [
            ((today_vn - timedelta(days=offset)).strftime("%Y-%m-%d"), (today_vn - timedelta(days=offset)).strftime("%d/%m"))
            for offset in range(6, -1, -1)
        ]

    if time_range == "30d":
        return [
            ((today_vn - timedelta(days=offset)).strftime("%Y-%m-%d"), (today_vn - timedelta(days=offset)).strftime("%d/%m"))
            for offset in range(29, -1, -1)
        ]

    if time_range == "12m":
        curr_month_idx = now_vn.year * 12 + (now_vn.month - 1)
        buckets: List[Tuple[str, str]] = []
        for offset in range(11, -1, -1):
            y, m0 = divmod(curr_month_idx - offset, 12)
            m = m0 + 1
            buckets.append((f"{y:04d}-{m:02d}", f"T{m:02d}/{str(y)[-2:]}"))
        return buckets

    valid_month_keys = sorted(k for k in existing_keys if k and len(k) == 7 and "-" in k)
    if not valid_month_keys:
        curr_month_idx = now_vn.year * 12 + (now_vn.month - 1)
        buckets = []
        for offset in range(5, -1, -1):
            y, m0 = divmod(curr_month_idx - offset, 12)
            m = m0 + 1
            buckets.append((f"{y:04d}-{m:02d}", f"T{m:02d}/{str(y)[-2:]}"))
        return buckets

    first_y, first_m = map(int, valid_month_keys[0].split("-"))
    start_idx = first_y * 12 + (first_m - 1)
    end_idx = now_vn.year * 12 + (now_vn.month - 1)
    if end_idx - start_idx > 23:
        start_idx = end_idx - 23

    buckets = []
    for idx in range(start_idx, end_idx + 1):
        y, m0 = divmod(idx, 12)
        m = m0 + 1
        buckets.append((f"{y:04d}-{m:02d}", f"T{m:02d}/{str(y)[-2:]}"))
    return buckets


def build_slow_moving_items(
    slow_candidates: List[Dict[str, Any]],
    sold_30d_map: Dict[str, int],
) -> Tuple[List[Dict[str, Any]], int]:
    """Định giá tồn kho, sắp xếp ưu tiên hàng bán 0 đơn & tồn cao nhất, trả về (top_20, tổng số)."""
    items: List[Dict[str, Any]] = []
    for item in slow_candidates:
        pid = str(item.get("product_id") or "")
        sold_30 = sold_30d_map.get(pid, 0)
        price_val = float(item.get("price") or 0.0)
        imp_val = float(item.get("import_price") or 0.0)
        effective_imp = imp_val if imp_val > 0 else round(price_val * 0.7)
        stock_val = int(item.get("stock") or 0)
        items.append(
            {
                "product_id": pid,
                "name": item.get("name") or "Sản phẩm thể thao",
                "sport_type": normalize_sport_name(item.get("sport_type")),
                "image_url": item.get("image_url") or "",
                "price": round(price_val),
                "import_price": round(effective_imp),
                "stock": stock_val,
                "sold_30d": sold_30,
                "discount_percent": int(item.get("discount_percent") or 0),
                "inventory_value": round(stock_val * effective_imp),
            }
        )
    items.sort(key=lambda x: (x["sold_30d"], -x["stock"]))
    return items[:20], len(items)


def build_low_stock_items(raw_items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Chuẩn hóa danh sách sản phẩm cảnh báo sắp hết hàng (< 10)."""
    return [
        {
            "product_id": str(p.get("product_id") or ""),
            "name": p.get("name") or "Sản phẩm thể thao",
            "sport_type": normalize_sport_name(p.get("sport_type")),
            "image_url": p.get("image_url") or "",
            "price": round(float(p.get("price") or 0.0)),
            "import_price": round(float(p.get("import_price") or 0.0)),
            "stock": int(p.get("stock") or 0),
        }
        for p in raw_items
    ]


def build_revenue_profit_series(
    safe_range: str,
    revenue_by_bucket: List[Dict[str, Any]],
    profit_by_bucket: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Tổng hợp chuỗi thời gian Doanh thu, Lợi nhuận gộp và Biên lợi nhuận cho Combo Chart."""
    rev_bucket_map = {
        row["_id"]: {
            "revenue": round(float(row.get("revenue", 0.0))),
            "orders": int(row.get("orders", 0)),
        }
        for row in revenue_by_bucket
        if row.get("_id")
    }
    profit_bucket_map = {
        row["_id"]: round(float(row.get("gross_profit", 0.0)))
        for row in profit_by_bucket
        if row.get("_id")
    }

    all_bucket_keys = list(set(rev_bucket_map.keys()) | set(profit_bucket_map.keys()))
    buckets = build_time_buckets(safe_range, all_bucket_keys)

    series: List[Dict[str, Any]] = []
    for bucket_key, bucket_label in buckets:
        rev_info = rev_bucket_map.get(bucket_key, {"revenue": 0, "orders": 0})
        rev_val = rev_info["revenue"]
        prof_val = profit_bucket_map.get(bucket_key, 0)
        margin_pct = round((prof_val / rev_val) * 100.0, 1) if rev_val > 0 else 0.0
        series.append(
            {
                "key": bucket_key,
                "label": bucket_label,
                "revenue": rev_val,
                "gross_profit": prof_val,
                "margin_percent": margin_pct,
                "orders": rev_info["orders"],
            }
        )
    return series


def build_category_revenue(raw_categories: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Gộp doanh thu theo tên bộ môn đã chuẩn hóa và tính tỷ trọng % cho Donut Chart."""
    merged_cats: Dict[str, Dict[str, Any]] = {}
    for row in raw_categories:
        cat_name = normalize_sport_name(row.get("_id"))
        if cat_name not in merged_cats:
            merged_cats[cat_name] = {
                "name": cat_name,
                "revenue": 0.0,
                "gross_profit": 0.0,
                "quantity_sold": 0,
            }
        merged_cats[cat_name]["revenue"] += float(row.get("revenue", 0.0))
        merged_cats[cat_name]["gross_profit"] += float(row.get("gross_profit", 0.0))
        merged_cats[cat_name]["quantity_sold"] += int(row.get("quantity_sold", 0))

    cat_list = sorted(merged_cats.values(), key=lambda x: x["revenue"], reverse=True)
    total_cat_revenue = sum(c["revenue"] for c in cat_list)

    return [
        {
            "name": c["name"],
            "revenue": round(c["revenue"]),
            "gross_profit": round(c["gross_profit"]),
            "quantity_sold": c["quantity_sold"],
            "share_percent": (
                round((c["revenue"] / total_cat_revenue) * 100.0, 1)
                if total_cat_revenue > 0
                else 0.0
            ),
        }
        for c in cat_list
    ]


def build_top_products(raw_top_products: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Định dạng Top 10 sản phẩm bán chạy nhất kèm biên lợi nhuận và tên rút gọn."""
    top_products: List[Dict[str, Any]] = []
    for idx, row in enumerate(raw_top_products, start=1):
        full_name = str(row.get("name") or "Sản phẩm thể thao").strip()
        short_name = full_name if len(full_name) <= 26 else f"{full_name[:25]}…"
        rev_val = round(float(row.get("revenue") or 0.0))
        prof_val = round(float(row.get("gross_profit") or 0.0))
        top_products.append(
            {
                "rank": idx,
                "product_id": str(row.get("_id") or ""),
                "name": full_name,
                "short_name": short_name,
                "sport_type": normalize_sport_name(row.get("sport_type")),
                "image_url": row.get("image_url") or "",
                "stock": int(row.get("stock") or 0),
                "is_active": bool(row.get("is_active", True)),
                "quantity_sold": int(row.get("quantity_sold") or 0),
                "revenue": rev_val,
                "gross_profit": prof_val,
                "margin_percent": round((prof_val / rev_val) * 100.0, 1) if rev_val > 0 else 0.0,
            }
        )
    return top_products


def build_conversion_funnel(
    funnel_res: List[Dict[str, Any]],
    total_interactions_all: int,
    valid_orders: int,
) -> Dict[str, Any]:
    """Tính toán Phễu chuyển đổi 3 bước từ dữ liệu interactions và đơn hàng hợp lệ."""
    inter_counts: Dict[str, int] = {
        str(row["_id"]): int(row.get("count", 0))
        for row in funnel_res
        if row.get("_id")
    }
    view_cnt = inter_counts.get("view", 0)
    click_cnt = inter_counts.get("click", 0)
    cart_cnt = inter_counts.get("add_to_cart", 0)
    wishlist_cnt = inter_counts.get("wishlist", 0)
    purchase_inter_cnt = inter_counts.get("purchase", 0)

    step_view_total = view_cnt + click_cnt
    step_cart_total = cart_cnt + wishlist_cnt
    step_purchase_total = valid_orders if valid_orders > 0 else purchase_inter_cnt

    view_to_cart_rate = (
        round((step_cart_total / step_view_total) * 100.0, 1) if step_view_total > 0 else 0.0
    )
    cart_to_purchase_rate = (
        round((step_purchase_total / step_cart_total) * 100.0, 1) if step_cart_total > 0 else 0.0
    )
    overall_conversion_rate = (
        round((step_purchase_total / step_view_total) * 100.0, 1) if step_view_total > 0 else 0.0
    )

    return {
        "total_interactions_in_range": sum(inter_counts.values()),
        "total_interactions_all_time": int(total_interactions_all),
        "overall_conversion_rate": overall_conversion_rate,
        "raw_breakdown": {
            "view": view_cnt,
            "click": click_cnt,
            "add_to_cart": cart_cnt,
            "wishlist": wishlist_cnt,
            "purchase_interactions": purchase_inter_cnt,
            "valid_orders": valid_orders,
        },
        "steps": [
            {
                "key": "view",
                "label": "Lượt xem & khám phá sản phẩm",
                "detail": f"{view_cnt:,} lượt xem · {click_cnt:,} lượt click gợi ý",
                "count": step_view_total,
                "conversion_from_prev": 100.0 if step_view_total > 0 else 0.0,
                "conversion_from_top": 100.0 if step_view_total > 0 else 0.0,
            },
            {
                "key": "add_to_cart",
                "label": "Thêm vào giỏ hàng & Yêu thích",
                "detail": f"{cart_cnt:,} thêm giỏ hàng · {wishlist_cnt:,} yêu thích",
                "count": step_cart_total,
                "conversion_from_prev": view_to_cart_rate,
                "conversion_from_top": view_to_cart_rate,
            },
            {
                "key": "purchase",
                "label": "Đặt mua thành công",
                "detail": f"{valid_orders:,} đơn hợp lệ · {purchase_inter_cnt:,} tín hiệu mua NCF",
                "count": step_purchase_total,
                "conversion_from_prev": cart_to_purchase_rate,
                "conversion_from_top": overall_conversion_rate,
            },
        ],
    }

