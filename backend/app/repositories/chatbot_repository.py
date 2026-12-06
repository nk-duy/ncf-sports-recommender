from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.models.product import Product
from app.models.voucher import Voucher

VISIBLE_PRODUCT_FILTER: Dict[str, Any] = {
    "is_active": {"$ne": False},
    "is_hidden": {"$ne": True},
    "is_deleted": {"$ne": True},
}


class ChatbotRepository:
    """Tầng truy vấn MongoDB (Repository) dành riêng cho Chatbot Tư vấn KADY Sports."""

    @staticmethod
    async def find_context_product(product_id: str) -> Optional[Product]:
        """Tìm sản phẩm khách hàng đang xem trên trang chi tiết."""
        return await Product.find_one(
            {
                "product_id": product_id,
                **VISIBLE_PRODUCT_FILTER,
            }
        )

    @staticmethod
    async def find_products_for_size_advice(
        product_type: str,
        allowed_genders: List[str],
        target_sport: Optional[str] = None,
    ) -> List[Product]:
        """Truy vấn sản phẩm còn hàng khớp loại hàng, giới tính và ưu tiên đúng bộ môn thể thao."""
        base_query: Dict[str, Any] = {
            **VISIBLE_PRODUCT_FILTER,
            "stock": {"$gt": 0},
            "product_type": product_type,
        }
        if allowed_genders:
            base_query["gender"] = {"$in": allowed_genders}
        if target_sport:
            sport_query = {**base_query, "sport_type": target_sport}
            candidate_pool = await Product.find(sport_query).limit(60).to_list()
            if len(candidate_pool) < 4:
                extra_pool = await Product.find(base_query).limit(60).to_list()
                seen_ids = {p.product_id for p in candidate_pool}
                candidate_pool.extend([p for p in extra_pool if p.product_id not in seen_ids])
            return candidate_pool
        return await Product.find(base_query).limit(80).to_list()

    @staticmethod
    async def find_active_vouchers() -> List[Voucher]:
        """Lấy toàn bộ mã giảm giá đang kích hoạt trên hệ thống."""
        return await Voucher.find({"is_active": True}).to_list()

    @staticmethod
    async def find_discounted_products(limit: int = 35) -> List[Product]:
        """Lấy nhóm sản phẩm đang khuyến mãi sắp xếp giảm dần theo phần trăm giảm giá."""
        now = datetime.now(timezone.utc)
        query = {
            **VISIBLE_PRODUCT_FILTER,
            "discount_percent": {"$gt": 0, "$lt": 100},
            "stock": {"$gt": 0},
            "$and": [
                {"$or": [{"discount_start_date": None}, {"discount_start_date": {"$lte": now}}]},
                {"$or": [{"discount_end_date": None}, {"discount_end_date": {"$gt": now}}]},
            ],
        }
        return (
            await Product.find(query)
            .sort("-discount_percent")
            .limit(limit)
            .to_list()
        )

    @staticmethod
    async def find_accessories(sport_type: Optional[str] = None, limit: int = 40) -> List[Product]:
        """Lấy danh sách phụ kiện thể thao (tùy chọn lọc theo bộ môn) khi giỏ hàng trống."""
        query: Dict[str, Any] = {**VISIBLE_PRODUCT_FILTER, "product_type": "Phụ kiện", "stock": {"$gt": 0}}
        if sport_type:
            query["sport_type"] = sport_type
        return await Product.find(query).limit(limit).to_list()

    @staticmethod
    async def find_search_candidates(
        sport_type: Optional[str] = None,
        product_type: Optional[str] = None,
        allowed_genders: Optional[List[str]] = None,
        promo_only: bool = False,
    ) -> List[Product]:
        """Truy vấn tập ứng viên sản phẩm còn hàng theo đa tiêu chí để xếp hạng lại bằng NCF."""
        query: Dict[str, Any] = {**VISIBLE_PRODUCT_FILTER, "stock": {"$gt": 0}}
        if sport_type:
            query["sport_type"] = sport_type
        if product_type:
            query["product_type"] = product_type
        if allowed_genders:
            query["gender"] = {"$in": allowed_genders}
        if promo_only:
            query["discount_percent"] = {"$gt": 0}
        return await Product.find(query).to_list()


chatbot_repository = ChatbotRepository()

