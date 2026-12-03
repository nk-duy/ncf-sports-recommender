import asyncio
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from beanie import PydanticObjectId
from bson import ObjectId

from app.core.search_utils import build_search_or_query
from app.models.interaction import Interaction
from app.models.order import Order
from app.models.product import Product
from app.models.review import Review

COLOR_NAME_MAP: Dict[str, str] = {
    "white": "Trắng",
    "black": "Đen",
    "blue": "Xanh Dương",
    "red": "Đỏ",
    "grey": "Xám",
    "gray": "Xám",
    "navy": "Xanh Navy",
    "yellow": "Vàng",
    "green": "Xanh Lá",
    "orange": "Cam",
    "pink": "Hồng",
}

SORT_FIELD_MAP: Dict[str, str] = {
    "discount_desc": "-discount_percent",
    "price_asc": "+price",
    "price_desc": "-price",
    "rating_desc": "-rating",
    "sold_desc": "-sold",
    "oldest": "+_id",
}

SEARCH_FIELDS: List[str] = ["name", "brand", "sport_type", "category", "description"]


def _append_or_condition(query: Dict[str, Any], condition: Dict[str, Any]) -> None:
    """Gộp an toàn các điều kiện $or vào $and khi query đã có sẵn $or."""
    if "$or" in query:
        existing_or = query.pop("$or")
        query["$and"] = query.get("$and", []) + [{"$or": existing_or}, condition]
    elif "$and" in query:
        query["$and"].append(condition)
    else:
        query.update(condition)


class ProductRepository:
    """Tầng truy vấn MongoDB (Repository) dành cho quản lý danh mục & chi tiết sản phẩm."""

    @staticmethod
    def build_filter_query(
        category: Optional[str] = None,
        product_type: Optional[str] = None,
        sport_type: Optional[str] = None,
        search: Optional[str] = None,
        brand: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        sizes: Optional[str] = None,
        colors: Optional[str] = None,
        gender: Optional[str] = None,
        is_promotion: Optional[bool] = None,
        include_hidden: bool = False,
        include_deleted: bool = False,
        include_inactive: bool = False,
    ) -> Dict[str, Any]:
        """Xây dựng bộ lọc truy vấn MongoDB đa tiêu chí cho sản phẩm."""
        query: Dict[str, Any] = {}

        if not include_inactive:
            query["is_active"] = {"$ne": False}
        if not include_hidden:
            query["is_hidden"] = {"$ne": True}
        if not include_deleted:
            query["is_deleted"] = {"$ne": True}

        if category:
            cat_list = [c.strip() for c in category.split(",") if c.strip()]
            if cat_list:
                _append_or_condition(
                    query,
                    {
                        "$or": [
                            {"sub_category": {"$in": cat_list}},
                            {"category": {"$in": cat_list}},
                        ]
                    },
                )

        if product_type:
            types = [t.strip() for t in product_type.split(",") if t.strip()]
            if len(types) == 1:
                query["product_type"] = types[0]
            elif len(types) > 1:
                query["product_type"] = {"$in": types}

        if sport_type:
            sports = [s.strip() for s in sport_type.split(",") if s.strip()]
            expanded_sports: List[str] = []
            for s in sports:
                s_low = s.lower()
                if s_low in ("đa dụng", "gym", "gym & fitness", "gym & đa dụng", "fitness"):
                    expanded_sports.extend(["Đa dụng", "Gym & Fitness", "Gym & Đa Dụng", "Gym"])
                elif s_low in ("bóng đá", "đá bóng", "bong da", "da bong", "football", "soccer"):
                    expanded_sports.extend(["Đá bóng", "Bóng đá"])
                else:
                    expanded_sports.append(s)
            unique_sports = list(set(expanded_sports))
            if len(unique_sports) == 1:
                query["sport_type"] = unique_sports[0]
            elif len(unique_sports) > 1:
                query["sport_type"] = {"$in": unique_sports}

        if search and search.strip():
            search_condition = build_search_or_query(SEARCH_FIELDS, search.strip())
            if search_condition:
                _append_or_condition(query, search_condition)

        if brand:
            brand_list = [b.strip() for b in brand.split(",") if b.strip()]
            if len(brand_list) == 1:
                query["brand"] = brand_list[0]
            elif len(brand_list) > 1:
                query["brand"] = {"$in": brand_list}

        if min_price is not None or max_price is not None:
            price_filter: Dict[str, float] = {}
            if min_price is not None:
                price_filter["$gte"] = min_price
            if max_price is not None:
                price_filter["$lte"] = max_price
            query["price"] = price_filter

        if sizes:
            size_list = [s.strip() for s in sizes.split(",") if s.strip()]
            if size_list:
                query["sizes"] = {"$in": size_list}

        if colors:
            raw_colors = [c.strip() for c in colors.split(",") if c.strip()]
            expanded: List[str] = []
            for c in raw_colors:
                expanded.append(c)
                c_low = c.lower()
                if c_low in COLOR_NAME_MAP:
                    expanded.append(COLOR_NAME_MAP[c_low])
                for en_name, vn_name in COLOR_NAME_MAP.items():
                    if vn_name.lower() == c_low:
                        expanded.append(en_name)
            if expanded:
                query["colors"] = {"$in": list(set(expanded))}

        if gender:
            gender_list = [g.strip() for g in gender.split(",") if g.strip()]
            if len(gender_list) == 1:
                query["gender"] = gender_list[0]
            elif len(gender_list) > 1:
                query["gender"] = {"$in": gender_list}

        if is_promotion:
            query["discount_percent"] = {"$gt": 0}
            if not include_hidden:
                now = datetime.now(timezone.utc)
                promo_condition = {
                    "$or": [
                        {"discount_end_date": None},
                        {"discount_end_date": {"$gt": now}},
                    ]
                }
                if "$or" in query:
                    existing_or = query.pop("$or")
                    query["$and"] = query.get("$and", []) + [{"$or": existing_or}, promo_condition]
                else:
                    query["$and"] = query.get("$and", []) + [promo_condition]

        return query

    @staticmethod
    async def find_paginated(
        query: Dict[str, Any],
        skip: int,
        limit: int,
        sort_by: Optional[str] = None,
    ) -> Tuple[List[Product], int]:
        """Truy vấn danh sách sản phẩm phân trang kèm tổng số lượng bản ghi khớp."""
        find_query = Product.find(query)
        total = await find_query.count()
        sort_expr = SORT_FIELD_MAP.get(sort_by or "", "-_id")
        products = await find_query.sort(sort_expr).skip(skip).limit(limit).to_list()
        return products, total

    @staticmethod
    async def find_featured(limit: int = 5) -> List[Product]:
        """Truy vấn các sản phẩm nổi bật (rating >= 4.0, có ảnh, đang hiển thị)."""
        return (
            await Product.find(
                {
                    "rating": {"$gte": 4.0},
                    "image_url": {"$ne": ""},
                    "is_active": {"$ne": False},
                    "is_hidden": {"$ne": True},
                    "is_deleted": {"$ne": True},
                }
            )
            .limit(limit)
            .to_list()
        )

    @staticmethod
    async def find_by_id_or_object_id(product_id: str) -> Optional[Product]:
        """Tìm sản phẩm theo product_id (ASIN/SKU) hoặc fallback MongoDB ObjectId."""
        raw = str(product_id).strip()
        if not raw:
            return None
        product = await Product.find_one(Product.product_id == raw)
        if not product and ObjectId.is_valid(raw):
            try:
                product = await Product.get(PydanticObjectId(raw))
            except Exception:
                return None
        return product

    @staticmethod
    async def find_by_product_id(product_id: str) -> Optional[Product]:
        """Tìm chính xác sản phẩm theo product_id."""
        return await Product.find_one(Product.product_id == product_id)

    @staticmethod
    async def get_order_counts_map(product_ids: Optional[List[str]] = None) -> Dict[str, int]:
        """Thống kê số lượng đơn hàng phát sinh theo từng product_id bằng 1 aggregation duy nhất."""
        col = Order.get_pymongo_collection()
        pipeline: List[Dict[str, Any]] = []
        if product_ids:
            pipeline.append({"$match": {"items.product_id": {"$in": product_ids}}})
        pipeline.append({"$unwind": "$items"})
        if product_ids:
            pipeline.append({"$match": {"items.product_id": {"$in": product_ids}}})
        pipeline.extend(
            [
                {"$group": {"_id": "$items.product_id", "order_ids": {"$addToSet": "$_id"}}},
                {"$project": {"order_count": {"$size": "$order_ids"}}},
            ]
        )
        results = await col.aggregate(pipeline).to_list(length=None)
        return {
            str(row["_id"]): int(row.get("order_count", 0))
            for row in results
            if row.get("_id")
        }

    @staticmethod
    async def count_dependencies(product_id: str) -> Tuple[int, int, int]:
        """Đếm song song số đơn hàng, đánh giá và tương tác NCF gắn với product_id."""
        order_count, review_count, interaction_count = await asyncio.gather(
            Order.find({"items.product_id": product_id}).count(),
            Review.find(Review.product_id == product_id).count(),
            Interaction.find(Interaction.product_id == product_id).count(),
        )
        return int(order_count), int(review_count), int(interaction_count)

    @staticmethod
    async def get_distinct_brands() -> List[str]:
        """Lấy danh sách thương hiệu không trùng lặp đã chuẩn hóa từ MongoDB."""
        col = Product.get_pymongo_collection()
        brands = await col.distinct("brand")
        valid_brands = [b.strip() for b in brands if b and isinstance(b, str) and b.strip()]
        return sorted(set(valid_brands))


product_repository = ProductRepository()

