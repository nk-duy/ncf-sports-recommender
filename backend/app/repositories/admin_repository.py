import asyncio
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from app.models.interaction import Interaction
from app.models.order import Order
from app.models.product import Product
from app.models.user import User

CANCELLED_STATUSES: List[str] = ["cancelled", "rejected", "canceled", "đã hủy", "từ chối"]
PENDING_STATUSES: List[str] = ["pending", "chờ xác nhận", "chờ xử lý"]

ACTIVE_PRODUCT_FILTER: Dict[str, Any] = {
    "is_active": {"$ne": False},
    "is_deleted": {"$ne": True},
    "is_hidden": {"$ne": True},
}


def _valid_status_expr() -> Dict[str, Any]:
    """Biểu thức MongoDB lọc các đơn hàng hợp lệ (không bị hủy/từ chối)."""
    return {
        "$not": [{"$in": [{"$toLower": {"$ifNull": ["$status", ""]}}, CANCELLED_STATUSES]}]
    }


def _bucket_date_expr(date_format: str) -> Dict[str, Any]:
    """Biểu thức MongoDB chuyển đổi created_at sang khóa ngày/tháng theo giờ Việt Nam (+07:00)."""
    return {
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
    }


class AdminRepository:
    """Tầng truy cập dữ liệu (Repository) chứa toàn bộ MongoDB Aggregation Pipelines cho Admin Dashboard."""

    @staticmethod
    async def fetch_quick_summary() -> Tuple[int, int, Dict[str, Any]]:
        """Truy vấn song song tổng người dùng, sản phẩm chưa xóa và tổng hợp nhanh đơn hàng."""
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
        return int(total_users), int(total_products), summary

    @staticmethod
    async def fetch_analytics_datasets(
        start_utc: Optional[datetime],
        prev_start_utc: Optional[datetime],
        prev_end_utc: Optional[datetime],
        thirty_days_ago_utc: datetime,
        date_format: str,
    ) -> Dict[str, Any]:
        """Thực thi song song các Aggregation Pipeline chính cho trang phân tích Dashboard."""
        orders_col = Order.get_pymongo_collection()
        products_col = Product.get_pymongo_collection()
        interactions_col = Interaction.get_pymongo_collection()

        date_match: Dict[str, Any] = {"created_at": {"$gte": start_utc}} if start_utc is not None else {}
        valid_status = _valid_status_expr()
        bucket_expr = _bucket_date_expr(date_format)

        order_kpi_pipeline = [
            {"$match": date_match},
            {
                "$project": {
                    "total_amount": {"$toDouble": {"$ifNull": ["$total_amount", 0]}},
                    "status_lower": {"$toLower": {"$ifNull": ["$status", ""]}},
                    "bucket": bucket_expr,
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
                        {
                            "$match": {
                                "status_lower": {"$nin": CANCELLED_STATUSES},
                                "bucket": {"$ne": None},
                            }
                        },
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

        if prev_start_utc is not None and prev_end_utc is not None:
            prev_pipeline = [
                {
                    "$match": {
                        "created_at": {"$gte": prev_start_utc, "$lt": prev_end_utc},
                        "$expr": valid_status,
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

        items_finance_pipeline = [
            {"$match": {**date_match, "$expr": valid_status}},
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
                    "bucket": bucket_expr,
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

        low_stock_pipeline = [
            {"$match": {**ACTIVE_PRODUCT_FILTER, "stock": {"$lt": 10}}},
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

        sold_30d_pipeline = [
            {
                "$match": {
                    "created_at": {"$gte": thirty_days_ago_utc},
                    "$expr": valid_status,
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

        interaction_match: Dict[str, Any] = (
            {"timestamp": {"$gte": start_utc}} if start_utc is not None else {}
        )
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
            products_col.count_documents(ACTIVE_PRODUCT_FILTER),
            User.count(),
        )

        return {
            "order_kpi_res": order_kpi_res,
            "prev_kpi_res": prev_kpi_res,
            "items_finance_res": items_finance_res,
            "low_stock_res": low_stock_res,
            "sold_30d_res": sold_30d_res,
            "funnel_res": funnel_res,
            "total_interactions_all": int(total_interactions_all),
            "total_active_products": int(total_active_products),
            "total_users": int(total_users),
        }

    @staticmethod
    async def fetch_slow_moving_candidates(fast_moving_pids: List[str], limit: int = 60) -> List[Dict[str, Any]]:
        """Truy vấn các sản phẩm đang kinh doanh có tồn kho >= 10 và sức bán thấp trong 30 ngày."""
        products_col = Product.get_pymongo_collection()
        pipeline = [
            {
                "$match": {
                    **ACTIVE_PRODUCT_FILTER,
                    "stock": {"$gte": 10},
                    "product_id": {"$nin": fast_moving_pids},
                }
            },
            {"$sort": {"stock": -1}},
            {"$limit": limit},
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
        return await products_col.aggregate(pipeline).to_list(length=limit)


admin_repository = AdminRepository()

