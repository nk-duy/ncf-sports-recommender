import asyncio
from typing import Any, Dict, List, Optional

from bson import ObjectId

from app.models.interaction import Interaction
from app.models.product import Product
from app.models.user import User

ACTIVE_PRODUCT_FILTER: Dict[str, Any] = {
    "is_active": {"$ne": False},
    "is_hidden": {"$ne": True},
    "is_deleted": {"$ne": True},
}


class RecommendationRepository:
    """Tầng truy vấn MongoDB (Repository) dành cho hệ thống gợi ý NCF & Cold-Start."""

    @staticmethod
    def build_active_query(
        exclude_ids: Optional[List[str]] = None,
        extra: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Tạo điều kiện lọc sản phẩm đang kinh doanh, không ẩn và không nằm trong thùng rác."""
        query: Dict[str, Any] = dict(ACTIVE_PRODUCT_FILTER)
        if exclude_ids:
            query["product_id"] = {"$nin": exclude_ids}
        if extra:
            query.update(extra)
        return query

    async def find_recent_user_interactions(self, user_id: str, limit: int = 40) -> List[Interaction]:
        """Lấy lịch sử tương tác gần nhất của người dùng."""
        return await Interaction.find({"user_id": user_id}).sort("-timestamp").limit(limit).to_list()

    async def find_product_by_id(self, product_id: str) -> Optional[Product]:
        """Tìm một sản phẩm theo product_id."""
        return await Product.find_one({"product_id": product_id})

    async def find_user_by_id_or_username(self, user_id: str) -> Optional[User]:
        """Tìm người dùng theo ObjectId hoặc username."""
        query_uid = {"_id": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {"username": user_id}
        return await User.find_one(query_uid)

    async def find_products_by_ids(self, product_ids: List[str]) -> List[Product]:
        """Lấy danh sách sản phẩm theo danh sách product_id (bỏ qua trạng thái hiển thị)."""
        if not product_ids:
            return []
        return await Product.find({"product_id": {"$in": product_ids}}).to_list()

    async def find_active_products_by_ids(self, product_ids: List[str]) -> List[Product]:
        """Lấy danh sách sản phẩm đang hiển thị thuộc tập product_id cho trước."""
        if not product_ids:
            return []
        query = self.build_active_query(extra={"product_id": {"$in": product_ids}})
        return await Product.find(query).to_list()

    async def find_all_active_products(self) -> List[Product]:
        """Lấy toàn bộ sản phẩm đang hoạt động (phục vụ Biểu đồ Radar 8 bộ môn)."""
        return await Product.find(self.build_active_query()).to_list()

    async def find_context_candidates(
        self,
        target_sport: Optional[str],
        exclude_ids: List[str],
        top_k: int,
        discovery_mode: bool = False,
    ) -> List[Product]:
        """Lấy tập sản phẩm ứng viên theo ngữ cảnh bộ môn hoặc chế độ khám phá liên bộ môn."""
        base_query = self.build_active_query(exclude_ids=exclude_ids)

        candidates: List[Product] = []
        if discovery_mode and target_sport:
            # Khi bật chế độ khám phá liên bộ môn, lấy ứng viên từ các môn thể thao khác
            cross_query = {**base_query, "sport_type": {"$ne": target_sport}}
            same_query = {**base_query, "sport_type": target_sport}
            cross_prods, same_prods = await asyncio.gather(
                Product.find(cross_query).sort("-rating", "-reviews_count").limit(max(top_k * 3, 36)).to_list(),
                Product.find(same_query).limit(8).to_list(),
            )
            candidates = list(cross_prods) + list(same_prods)
        else:
            sport_query = dict(base_query)
            if target_sport:
                sport_query["sport_type"] = target_sport
            candidates = await Product.find(sport_query).to_list()
            if len(candidates) < max(top_k * 2, 16):
                fallback_query = dict(base_query)
                if target_sport:
                    fallback_query["sport_type"] = {"$ne": target_sport}
                more_candidates = (
                    await Product.find(fallback_query).sort("-rating", "-reviews_count").limit(20).to_list()
                )
                candidates.extend(more_candidates)

        if not candidates:
            candidates = await Product.find(base_query).sort("-rating", "-reviews_count").limit(top_k * 3).to_list()

        return candidates

    async def find_diverse_trending_candidates(
        self,
        main_sports: List[str],
        exclude_ids: List[str],
        top_k: int,
    ) -> List[Product]:
        """Lấy song song tập sản phẩm nổi bật trải đều các bộ môn thể thao chính."""
        base_query = self.build_active_query(exclude_ids=exclude_ids)
        sport_batches = await asyncio.gather(
            *[
                Product.find({**base_query, "sport_type": sport})
                .sort("-rating", "-reviews_count")
                .limit(8)
                .to_list()
                for sport in main_sports
            ]
        )

        collected: List[Product] = []
        for prods in sport_batches:
            if prods:
                collected.extend(prods[:5])

        if len(collected) < top_k * 2:
            more = await Product.find(base_query).sort("-rating", "-reviews_count").limit(top_k * 3).to_list()
            existing_ids = {p.product_id for p in collected}
            for item in more:
                if item.product_id not in existing_ids:
                    collected.append(item)

        return collected

    async def find_cross_sell_accessories(
        self,
        exclude_ids: List[str],
        cart_sports: List[str],
        limit: int,
    ) -> List[Product]:
        """Tìm phụ kiện thể thao cùng bộ môn với sản phẩm trong giỏ hàng."""
        extra: Dict[str, Any] = {}
        if cart_sports:
            extra["sport_type"] = {"$in": cart_sports}
            extra["product_type"] = "Phụ kiện"
        query = self.build_active_query(exclude_ids=exclude_ids, extra=extra)
        return await Product.find(query).sort("-rating").limit(limit).to_list()

    async def find_top_rated_products(self, exclude_ids: List[str], limit: int) -> List[Product]:
        """Lấy danh sách sản phẩm đánh giá cao nhất (dự phòng khi thiếu ứng viên)."""
        query = self.build_active_query(exclude_ids=exclude_ids)
        return await Product.find(query).sort("-rating", "-reviews_count").limit(limit).to_list()


recommendation_repository = RecommendationRepository()

