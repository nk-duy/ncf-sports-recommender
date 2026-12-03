import asyncio
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from app.core.cache import cache_response, fast_cache
from app.models.interaction import Interaction
from app.models.order import Order
from app.models.product import Product
from app.models.user import User

VN_TZ = timezone(timedelta(hours=7))

CANCELLED_STATUSES = ["cancelled", "rejected", "canceled", "đã hủy", "từ chối"]
PENDING_STATUSES = ["pending", "chờ xác nhận", "chờ xử lý"]
VALID_RANGES = {"7d", "30d", "12m", "all"}

SPORT_NAME_NORMALIZATION = {
    "đa dụng": "Gym & Fitness",
    "gym": "Gym & Fitness",
    "gym & đa dụng": "Gym & Fitness",
    "bóng đá": "Đá bóng",
    "football": "Đá bóng",
    "soccer": "Đá bóng",
    "dã ngoại / cắm trại": "Dã ngoại",
}


def _normalize_sport_name(raw_name: Optional[str]) -> str:
    cleaned = (raw_name or "").strip()
    if not cleaned:
        return "Thể thao khác"
    return SPORT_NAME_NORMALIZATION.get(cleaned.lower(), cleaned)


def _resolve_time_window(
    time_range: str,
) -> Tuple[Optional[datetime], Optional[datetime], Optional[datetime], str]:
    """
    Tính cửa sổ thời gian (UTC naive để khớp BSON Date MongoDB) theo múi giờ Việt Nam (UTC+7).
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
        # 12 tháng gần nhất tính từ đầu tháng cách đây 11 tháng
        month_index = now_vn.year * 12 + (now_vn.month - 1) - 11
        start_year, start_month = divmod(month_index, 12)
        start_vn = now_vn.replace(
            year=start_year, month=start_month + 1, day=1,
            hour=0, minute=0, second=0, microsecond=0,
        )
        prev_month_index = month_index - 12
        prev_year, prev_month = divmod(prev_month_index, 12)
        prev_start_vn = now_vn.replace(
            year=prev_year, month=prev_month + 1, day=1,
            hour=0, minute=0, second=0, microsecond=0,
        )
        return (
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            prev_start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            start_vn.astimezone(timezone.utc).replace(tzinfo=None),
            "month",
        )

    return None, None, None, "month"


def _build_time_buckets(time_range: str, existing_keys: List[str]) -> List[Tuple[str, str]]:
    """Sinh đầy đủ các mốc thời gian liên tục (key, label) để biểu đồ không bị đứt đoạn."""
    now_vn = datetime.now(VN_TZ)
    today_vn = now_vn.replace(hour=0, minute=0, second=0, microsecond=0)

    if time_range == "7d":
        buckets = []
        for offset in range(6, -1, -1):
            d = today_vn - timedelta(days=offset)
            buckets.append((d.strftime("%Y-%m-%d"), d.strftime("%d/%m")))
        return buckets

    if time_range == "30d":
        buckets = []
        for offset in range(29, -1, -1):
            d = today_vn - timedelta(days=offset)
            buckets.append((d.strftime("%Y-%m-%d"), d.strftime("%d/%m")))
        return buckets

    if time_range == "12m":
        buckets = []
        curr_month_idx = now_vn.year * 12 + (now_vn.month - 1)
        for offset in range(11, -1, -1):
            y, m0 = divmod(curr_month_idx - offset, 12)
            m = m0 + 1
            buckets.append((f"{y:04d}-{m:02d}", f"T{m:02d}/{str(y)[-2:]}"))
        return buckets

    # Chế độ "all": sinh trục tháng liên tục từ tháng có dữ liệu đầu tiên đến tháng hiện tại
    valid_month_keys = sorted(k for k in existing_keys if k and len(k) == 7 and "-" in k)
    if not valid_month_keys:
        # Không có đơn hàng -> trả về 6 tháng gần nhất với giá trị 0
        buckets = []
        curr_month_idx = now_vn.year * 12 + (now_vn.month - 1)
        for offset in range(5, -1, -1):
            y, m0 = divmod(curr_month_idx - offset, 12)
            m = m0 + 1
            buckets.append((f"{y:04d}-{m:02d}", f"T{m:02d}/{str(y)[-2:]}"))
        return buckets

    first_y, first_m = map(int, valid_month_keys[0].split("-"))
    start_idx = first_y * 12 + (first_m - 1)
    end_idx = now_vn.year * 12 + (now_vn.month - 1)
    # Giới hạn tối đa 24 tháng gần nhất nếu dữ liệu kéo dài nhiều năm
    if end_idx - start_idx > 23:
        start_idx = end_idx - 23

    buckets = []
    for idx in range(start_idx, end_idx + 1):
        y, m0 = divmod(idx, 12)
        m = m0 + 1
        buckets.append((f"{y:04d}-{m:02d}", f"T{m:02d}/{str(y)[-2:]}"))
    return buckets


class AdminService:
    @staticmethod
    @cache_response(ttl=300, prefix="dashboard_stats:summary")
    async def get_dashboard_stats() -> Dict[str, Any]:
        """Thống kê tổng quan nhanh (Tối ưu bằng MongoDB Aggregation & Cache 5 phút)"""
        orders_col = Order.get_pymongo_collection()

        pipeline = [
            {
                "$project": {
                    "total_amount": {"$toDouble": {"$ifNull": ["$total_amount", 0]}},
                    "status_lower": {"$toLower": {"$ifNull": ["$status", ""]}},
                }
            },
            {
                "$group": {
                    "_id": None,
                    "total_orders": {"$sum": 1},
                    "total_revenue": {
                        "$sum": {
                            "$cond": [
                                {"$in": ["$status_lower", CANCELLED_STATUSES]},
                                0,
                                "$total_amount",
                            ]
                        }
                    },
                    "pending_orders": {
                        "$sum": {
                            "$cond": [
                                {"$in": ["$status_lower", PENDING_STATUSES]},
                                1,
                                0,
                            ]
                        }
                    },
                }
            },
        ]

        total_users, total_products, order_agg = await asyncio.gather(
            User.count(),
            Product.find({"is_deleted": {"$ne": True}}).count(),
            orders_col.aggregate(pipeline).to_list(length=1),
        )

        summary = order_agg[0] if order_agg else {}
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
        API thống kê chiến lược toàn diện cho Admin Dashboard sử dụng MongoDB Aggregation Pipeline:
        1. KPI tổng quan: Doanh thu, Lợi nhuận gộp (% biên), Đơn hàng (tỷ lệ hủy, chờ xác nhận), Cảnh báo kho.
        2. Biểu đồ Doanh thu & Lợi nhuận gộp theo thời gian + Cơ cấu doanh thu theo Danh mục thể thao.
        3. Top 10 sản phẩm bán chạy nhất (SL bán, doanh thu, lợi nhuận) + Bảng cảnh báo kho (Sắp hết hàng / Bán chậm 30 ngày).
        4. Phễu chuyển đổi hành vi khách hàng thực tế từ collection `interactions` và `orders`.
        """
        safe_range = time_range if time_range in VALID_RANGES else "30d"
        start_utc, prev_start_utc, prev_end_utc, granularity = _resolve_time_window(safe_range)
        date_format = "%Y-%m-%d" if granularity == "day" else "%Y-%m"

        orders_col = Order.get_pymongo_collection()
        products_col = Product.get_pymongo_collection()
        interactions_col = Interaction.get_pymongo_collection()

        date_match: Dict[str, Any] = {}
        if start_utc is not None:
            date_match["created_at"] = {"$gte": start_utc}

        valid_status_expr = {
            "$not": [{"$in": [{"$toLower": {"$ifNull": ["$status", ""]}}, CANCELLED_STATUSES]}]
        }

        # ------------------------------------------------------------------
        # 1. Pipeline KPI đơn hàng & doanh thu theo mốc thời gian (cấp đơn)
        # ------------------------------------------------------------------
        order_kpi_pipeline = [
            {"$match": date_match},
            {
                "$project": {
                    "total_amount": {"$toDouble": {"$ifNull": ["$total_amount", 0]}},
                    "status_lower": {"$toLower": {"$ifNull": ["$status", ""]}},
                    "bucket": {
                        "$cond": [
                            {"$ne": ["$created_at", None]},
                            {
                                "$dateToString": {
                                    "format": date_format,
                                    "date": "$created_at",
                                    "timezone": "+07:00",
                                }
                            },
                            None,
                        ]
                    },
                }
            },
            {
                "$facet": {
                    "summary": [
                        {
                            "$group": {
                                "_id": None,
                                "total_orders": {"$sum": 1},
                                "valid_orders": {
                                    "$sum": {
                                        "$cond": [
                                            {"$in": ["$status_lower", CANCELLED_STATUSES]},
                                            0,
                                            1,
                                        ]
                                    }
                                },
                                "cancelled_orders": {
                                    "$sum": {
                                        "$cond": [
                                            {"$in": ["$status_lower", CANCELLED_STATUSES]},
                                            1,
                                            0,
                                        ]
                                    }
                                },
                                "pending_orders": {
                                    "$sum": {
                                        "$cond": [
                                            {"$in": ["$status_lower", PENDING_STATUSES]},
                                            1,
                                            0,
                                        ]
                                    }
                                },
                                "total_revenue": {
                                    "$sum": {
                                        "$cond": [
                                            {"$in": ["$status_lower", CANCELLED_STATUSES]},
                                            0,
                                            "$total_amount",
                                        ]
                                    }
                                },
                            }
                        }
                    ],
                    "revenue_by_bucket": [
                        {"$match": {"status_lower": {"$nin": CANCELLED_STATUSES}, "bucket": {"$ne": None}}},
                        {
                            "$group": {
                                "_id": "$bucket",
                                "revenue": {"$sum": "$total_amount"},
                                "orders": {"$sum": 1},
                            }
                        },
                    ],
                }
            },
        ]

        # ------------------------------------------------------------------
        # 2. Pipeline kỳ trước (để tính % tăng trưởng doanh thu thực tế)
        # ------------------------------------------------------------------
        prev_kpi_coro = None
        if prev_start_utc is not None and prev_end_utc is not None:
            prev_pipeline = [
                {
                    "$match": {
                        "created_at": {"$gte": prev_start_utc, "$lt": prev_end_utc},
                        "$expr": valid_status_expr,
                    }
                },
                {
                    "$group": {
                        "_id": None,
                        "prev_revenue": {"$sum": {"$toDouble": {"$ifNull": ["$total_amount", 0]}}},
                        "prev_orders": {"$sum": 1},
                    }
                },
            ]
            prev_kpi_coro = orders_col.aggregate(prev_pipeline).to_list(length=1)
        else:
            prev_kpi_coro = asyncio.sleep(0, result=[])

        # ------------------------------------------------------------------
        # 3. Pipeline chi tiết line-item (Lợi nhuận gộp, Cơ cấu danh mục, Top 10 sản phẩm)
        # ------------------------------------------------------------------
        items_finance_pipeline = [
            {"$match": {**date_match, "$expr": valid_status_expr}},
            {"$unwind": "$items"},
            {
                "$lookup": {
                    "from": "products",
                    "localField": "items.product_id",
                    "foreignField": "product_id",
                    "pipeline": [
                        {
                            "$project": {
                                "_id": 0,
                                "product_id": 1,
                                "name": 1,
                                "import_price": 1,
                                "sport_type": 1,
                                "category": 1,
                                "image_url": 1,
                                "stock": 1,
                                "is_active": 1,
                            }
                        }
                    ],
                    "as": "prod_docs",
                }
            },
            {
                "$addFields": {
                    "prod_doc": {"$arrayElemAt": ["$prod_docs", 0]},
                    "qty": {"$toInt": {"$ifNull": ["$items.quantity", 1]}},
                    "unit_price": {"$toDouble": {"$ifNull": ["$items.price", 0]}},
                    "bucket": {
                        "$cond": [
                            {"$ne": ["$created_at", None]},
                            {
                                "$dateToString": {
                                    "format": date_format,
                                    "date": "$created_at",
                                    "timezone": "+07:00",
                                }
                            },
                            None,
                        ]
                    },
                }
            },
            {
                "$addFields": {
                    "has_real_import_price": {
                        "$gt": [{"$toDouble": {"$ifNull": ["$prod_doc.import_price", 0]}}, 0]
                    },
                    "effective_import_price": {
                        "$cond": [
                            {"$gt": [{"$toDouble": {"$ifNull": ["$prod_doc.import_price", 0]}}, 0]},
                            {"$toDouble": "$prod_doc.import_price"},
                            {"$multiply": ["$unit_price", 0.7]},
                        ]
                    },
                }
            },
            {
                "$addFields": {
                    "item_revenue": {"$multiply": ["$unit_price", "$qty"]},
                    "item_cost": {"$multiply": ["$effective_import_price", "$qty"]},
                    "item_profit": {
                        "$multiply": [
                            {"$subtract": ["$unit_price", "$effective_import_price"]},
                            "$qty",
                        ]
                    },
                    "raw_sport": {
                        "$ifNull": [
                            "$prod_doc.sport_type",
                            {
                                "$ifNull": [
                                    {"$arrayElemAt": ["$prod_doc.category", 0]},
                                    "Thể thao khác",
                                ]
                            },
                        ]
                    },
                }
            },
            {
                "$facet": {
                    "totals": [
                        {
                            "$group": {
                                "_id": None,
                                "items_revenue": {"$sum": "$item_revenue"},
                                "total_cost": {"$sum": "$item_cost"},
                                "gross_profit": {"$sum": "$item_profit"},
                                "total_units_sold": {"$sum": "$qty"},
                                "fallback_items_count": {
                                    "$sum": {"$cond": ["$has_real_import_price", 0, 1]}
                                },
                            }
                        }
                    ],
                    "profit_by_bucket": [
                        {"$match": {"bucket": {"$ne": None}}},
                        {
                            "$group": {
                                "_id": "$bucket",
                                "gross_profit": {"$sum": "$item_profit"},
                                "items_revenue": {"$sum": "$item_revenue"},
                            }
                        },
                    ],
                    "category_revenue": [
                        {
                            "$group": {
                                "_id": "$raw_sport",
                                "revenue": {"$sum": "$item_revenue"},
                                "gross_profit": {"$sum": "$item_profit"},
                                "quantity_sold": {"$sum": "$qty"},
                            }
                        },
                        {"$sort": {"revenue": -1}},
                    ],
                    "top_products": [
                        {
                            "$group": {
                                "_id": "$items.product_id",
                                "name": {
                                    "$first": {
                                        "$ifNull": ["$prod_doc.name", "$items.product_name"]
                                    }
                                },
                                "image_url": {
                                    "$first": {
                                        "$ifNull": ["$prod_doc.image_url", "$items.image_url"]
                                    }
                                },
                                "sport_type": {"$first": "$raw_sport"},
                                "stock": {"$first": {"$ifNull": ["$prod_doc.stock", 0]}},
                                "is_active": {"$first": {"$ifNull": ["$prod_doc.is_active", True]}},
                                "quantity_sold": {"$sum": "$qty"},
                                "revenue": {"$sum": "$item_revenue"},
                                "gross_profit": {"$sum": "$item_profit"},
                            }
                        },
                        {"$sort": {"quantity_sold": -1, "revenue": -1}},
                        {"$limit": 10},
                    ],
                }
            },
        ]

        # ------------------------------------------------------------------
        # 4. Pipeline Cảnh báo kho: Sắp hết hàng (< 10) & Bán chậm (30 ngày)
        # ------------------------------------------------------------------
        active_product_filter = {
            "is_active": {"$ne": False},
            "is_deleted": {"$ne": True},
            "is_hidden": {"$ne": True},
        }

        low_stock_pipeline = [
            {
                "$match": {
                    **active_product_filter,
                    "stock": {"$lt": 10},
                }
            },
            {
                "$facet": {
                    "counts": [
                        {
                            "$group": {
                                "_id": None,
                                "low_stock_total": {"$sum": 1},
                                "out_of_stock_total": {
                                    "$sum": {
                                        "$cond": [
                                            {"$lte": [{"$ifNull": ["$stock", 0]}, 0]},
                                            1,
                                            0,
                                        ]
                                    }
                                },
                                "critical_stock_total": {
                                    "$sum": {
                                        "$cond": [
                                            {"$lte": [{"$ifNull": ["$stock", 0]}, 3]},
                                            1,
                                            0,
                                        ]
                                    }
                                },
                            }
                        }
                    ],
                    "items": [
                        {"$sort": {"stock": 1, "name": 1}},
                        {"$limit": 20},
                        {
                            "$project": {
                                "_id": 0,
                                "product_id": 1,
                                "name": 1,
                                "price": {"$ifNull": ["$price", 0]},
                                "import_price": {"$ifNull": ["$import_price", 0]},
                                "stock": {"$ifNull": ["$stock", 0]},
                                "sport_type": {"$ifNull": ["$sport_type", "Thể thao"]},
                                "image_url": {"$ifNull": ["$image_url", ""]},
                            }
                        },
                    ],
                }
            },
        ]

        thirty_days_ago_utc = (datetime.now(VN_TZ) - timedelta(days=30)).astimezone(timezone.utc).replace(tzinfo=None)
        sold_30d_pipeline = [
            {
                "$match": {
                    "created_at": {"$gte": thirty_days_ago_utc},
                    "$expr": valid_status_expr,
                }
            },
            {"$unwind": "$items"},
            {
                "$group": {
                    "_id": "$items.product_id",
                    "sold_30d": {"$sum": {"$toInt": {"$ifNull": ["$items.quantity", 1]}}},
                }
            },
        ]

        # ------------------------------------------------------------------
        # 5. Pipeline Phễu chuyển đổi hành vi từ collection `interactions`
        # ------------------------------------------------------------------
        interaction_match: Dict[str, Any] = {}
        if start_utc is not None:
            interaction_match["timestamp"] = {"$gte": start_utc}

        funnel_pipeline = [
            {"$match": interaction_match},
            {
                "$group": {
                    "_id": {"$toLower": {"$ifNull": ["$interaction_type", "unknown"]}},
                    "count": {"$sum": 1},
                    "unique_users": {"$addToSet": "$user_id"},
                }
            },
            {
                "$project": {
                    "_id": 1,
                    "count": 1,
                    "unique_users_count": {"$size": "$unique_users"},
                }
            },
        ]

        # Thực thi song song toàn bộ các aggregation pipelines độc lập
        (
            order_kpi_res,
            prev_kpi_res,
            items_finance_res,
            low_stock_res,
            sold_30d_res,
            funnel_res,
            total_interactions_all,
            total_active_products,
            total_users,
        ) = await asyncio.gather(
            orders_col.aggregate(order_kpi_pipeline).to_list(length=1),
            prev_kpi_coro,
            orders_col.aggregate(items_finance_pipeline).to_list(length=1),
            products_col.aggregate(low_stock_pipeline).to_list(length=1),
            orders_col.aggregate(sold_30d_pipeline).to_list(length=None),
            interactions_col.aggregate(funnel_pipeline).to_list(length=None),
            interactions_col.count_documents({}),
            products_col.count_documents(active_product_filter),
            User.count(),
        )

        # Lấy danh sách sản phẩm bán chậm / tồn kho cao (đang kinh doanh, tồn >= 10, bán <= 2 trong 30 ngày)
        sold_30d_map: Dict[str, int] = {
            str(row["_id"]): int(row.get("sold_30d", 0))
            for row in sold_30d_res
            if row.get("_id")
        }
        fast_moving_pids = [pid for pid, qty in sold_30d_map.items() if qty > 2]

        slow_moving_pipeline = [
            {
                "$match": {
                    **active_product_filter,
                    "stock": {"$gte": 10},
                    "product_id": {"$nin": fast_moving_pids},
                }
            },
            {"$sort": {"stock": -1}},
            {"$limit": 60},
            {
                "$project": {
                    "_id": 0,
                    "product_id": 1,
                    "name": 1,
                    "price": {"$ifNull": ["$price", 0]},
                    "import_price": {"$ifNull": ["$import_price", 0]},
                    "stock": {"$ifNull": ["$stock", 0]},
                    "discount_percent": {"$ifNull": ["$discount_percent", 0]},
                    "sport_type": {"$ifNull": ["$sport_type", "Thể thao"]},
                    "image_url": {"$ifNull": ["$image_url", ""]},
                }
            },
        ]
        slow_candidates = await products_col.aggregate(slow_moving_pipeline).to_list(length=60)
        slow_moving_items: List[Dict[str, Any]] = []
        for item in slow_candidates:
            pid = str(item.get("product_id") or "")
            sold_30 = sold_30d_map.get(pid, 0)
            price_val = float(item.get("price") or 0.0)
            imp_val = float(item.get("import_price") or 0.0)
            effective_imp = imp_val if imp_val > 0 else round(price_val * 0.7)
            stock_val = int(item.get("stock") or 0)
            slow_moving_items.append(
                {
                    "product_id": pid,
                    "name": item.get("name") or "Sản phẩm thể thao",
                    "sport_type": _normalize_sport_name(item.get("sport_type")),
                    "image_url": item.get("image_url") or "",
                    "price": round(price_val),
                    "import_price": round(effective_imp),
                    "stock": stock_val,
                    "sold_30d": sold_30,
                    "discount_percent": int(item.get("discount_percent") or 0),
                    "inventory_value": round(stock_val * effective_imp),
                }
            )
        # Ưu tiên sản phẩm bán 0 đơn lên đầu, sau đó tồn kho cao nhất
        slow_moving_items.sort(key=lambda x: (x["sold_30d"], -x["stock"]))
        slow_moving_total = len(slow_moving_items)
        slow_moving_items = slow_moving_items[:20]

        # ------------------------------------------------------------------
        # Tổng hợp kết quả KPI
        # ------------------------------------------------------------------
        order_facet = order_kpi_res[0] if order_kpi_res else {}
        order_summary = (order_facet.get("summary") or [{}])[0]
        total_orders = int(order_summary.get("total_orders", 0))
        valid_orders = int(order_summary.get("valid_orders", 0))
        cancelled_orders = int(order_summary.get("cancelled_orders", 0))
        pending_orders = int(order_summary.get("pending_orders", 0))
        total_revenue = round(float(order_summary.get("total_revenue", 0.0)))

        cancel_rate_percent = (
            round((cancelled_orders / total_orders) * 100.0, 1) if total_orders > 0 else 0.0
        )

        prev_summary = prev_kpi_res[0] if prev_kpi_res else {}
        prev_revenue = float(prev_summary.get("prev_revenue", 0.0))
        revenue_growth_percent: Optional[float] = None
        if safe_range != "all" and prev_revenue > 0:
            revenue_growth_percent = round(((total_revenue - prev_revenue) / prev_revenue) * 100.0, 1)

        finance_facet = items_finance_res[0] if items_finance_res else {}
        finance_totals = (finance_facet.get("totals") or [{}])[0]
        items_revenue = float(finance_totals.get("items_revenue", 0.0))
        gross_profit = round(float(finance_totals.get("gross_profit", 0.0)))
        fallback_items_count = int(finance_totals.get("fallback_items_count", 0))

        # Tỷ suất lợi nhuận gộp tính trên doanh thu hợp lệ (hoặc doanh thu hàng hóa)
        margin_base = total_revenue if total_revenue > 0 else items_revenue
        gross_margin_percent = (
            round((gross_profit / margin_base) * 100.0, 1) if margin_base > 0 else 0.0
        )

        low_stock_facet = low_stock_res[0] if low_stock_res else {}
        low_stock_counts = (low_stock_facet.get("counts") or [{}])[0]
        low_stock_total = int(low_stock_counts.get("low_stock_total", 0))
        out_of_stock_total = int(low_stock_counts.get("out_of_stock_total", 0))
        critical_stock_total = int(low_stock_counts.get("critical_stock_total", 0))
        low_stock_items = [
            {
                "product_id": str(p.get("product_id") or ""),
                "name": p.get("name") or "Sản phẩm thể thao",
                "sport_type": _normalize_sport_name(p.get("sport_type")),
                "image_url": p.get("image_url") or "",
                "price": round(float(p.get("price") or 0.0)),
                "import_price": round(float(p.get("import_price") or 0.0)),
                "stock": int(p.get("stock") or 0),
            }
            for p in (low_stock_facet.get("items") or [])
        ]

        # ------------------------------------------------------------------
        # Chuỗi thời gian Doanh thu & Lợi nhuận gộp (Combo Chart)
        # ------------------------------------------------------------------
        rev_bucket_map = {
            row["_id"]: {
                "revenue": round(float(row.get("revenue", 0.0))),
                "orders": int(row.get("orders", 0)),
            }
            for row in (order_facet.get("revenue_by_bucket") or [])
            if row.get("_id")
        }
        profit_bucket_map = {
            row["_id"]: round(float(row.get("gross_profit", 0.0)))
            for row in (finance_facet.get("profit_by_bucket") or [])
            if row.get("_id")
        }

        all_bucket_keys = list(set(rev_bucket_map.keys()) | set(profit_bucket_map.keys()))
        buckets = _build_time_buckets(safe_range, all_bucket_keys)

        revenue_profit_series: List[Dict[str, Any]] = []
        for bucket_key, bucket_label in buckets:
            rev_info = rev_bucket_map.get(bucket_key, {"revenue": 0, "orders": 0})
            rev_val = rev_info["revenue"]
            prof_val = profit_bucket_map.get(bucket_key, 0)
            margin_pct = round((prof_val / rev_val) * 100.0, 1) if rev_val > 0 else 0.0
            revenue_profit_series.append(
                {
                    "key": bucket_key,
                    "label": bucket_label,
                    "revenue": rev_val,
                    "gross_profit": prof_val,
                    "margin_percent": margin_pct,
                    "orders": rev_info["orders"],
                }
            )

        # ------------------------------------------------------------------
        # Cơ cấu doanh thu theo Danh mục thể thao (Donut Chart)
        # ------------------------------------------------------------------
        merged_cats: Dict[str, Dict[str, Any]] = {}
        for row in (finance_facet.get("category_revenue") or []):
            cat_name = _normalize_sport_name(row.get("_id"))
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
        category_revenue: List[Dict[str, Any]] = []
        for c in cat_list:
            rev_r = round(c["revenue"])
            share_pct = round((c["revenue"] / total_cat_revenue) * 100.0, 1) if total_cat_revenue > 0 else 0.0
            category_revenue.append(
                {
                    "name": c["name"],
                    "revenue": rev_r,
                    "gross_profit": round(c["gross_profit"]),
                    "quantity_sold": c["quantity_sold"],
                    "share_percent": share_pct,
                }
            )

        # ------------------------------------------------------------------
        # Top 10 Sản phẩm bán chạy nhất (Horizontal Bar Chart)
        # ------------------------------------------------------------------
        top_products: List[Dict[str, Any]] = []
        for idx, row in enumerate(finance_facet.get("top_products") or [], start=1):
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
                    "sport_type": _normalize_sport_name(row.get("sport_type")),
                    "image_url": row.get("image_url") or "",
                    "stock": int(row.get("stock") or 0),
                    "is_active": bool(row.get("is_active", True)),
                    "quantity_sold": int(row.get("quantity_sold") or 0),
                    "revenue": rev_val,
                    "gross_profit": prof_val,
                    "margin_percent": round((prof_val / rev_val) * 100.0, 1) if rev_val > 0 else 0.0,
                }
            )

        # ------------------------------------------------------------------
        # Phễu chuyển đổi hành vi khách hàng (Conversion Funnel)
        # ------------------------------------------------------------------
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
        # Sử dụng số đơn đặt mua hợp lệ thực tế (nếu có); ghi chú kèm số tương tác purchase cho NCF
        step_purchase_total = valid_orders if valid_orders > 0 else purchase_inter_cnt

        view_to_cart_rate = (
            round((step_cart_total / step_view_total) * 100.0, 1)
            if step_view_total > 0
            else 0.0
        )
        cart_to_purchase_rate = (
            round((step_purchase_total / step_cart_total) * 100.0, 1)
            if step_cart_total > 0
            else 0.0
        )
        overall_conversion_rate = (
            round((step_purchase_total / step_view_total) * 100.0, 1)
            if step_view_total > 0
            else 0.0
        )

        conversion_funnel = {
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

        aov = round(total_revenue / valid_orders) if valid_orders > 0 else 0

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
                "aov": aov,
                "low_stock_count": low_stock_total,
                "out_of_stock_count": out_of_stock_total,
                "critical_stock_count": critical_stock_total,
                "slow_moving_count": slow_moving_total,
                "total_active_products": int(total_active_products),
                "total_users": int(total_users),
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
    async def invalidate_dashboard_cache():
        """Xóa cache thống kê dashboard khi có đơn hàng mới hoặc cập nhật trạng thái"""
        await fast_cache.invalidate_prefix("dashboard_stats:")


admin_service = AdminService()
