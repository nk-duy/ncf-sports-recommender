from typing import List
from fastapi import HTTPException
from app.models.interaction import Interaction
from app.models.product import Product
from app.models.user import User
from app.schemas.interaction import InteractionCreate

DEFAULT_WEIGHTS = {
    "view": 1.0,
    "click": 2.0,
    "add_to_cart": 3.5,
    "wishlist": 4.0,
    "purchase": 5.0,
    "review": 5.0
}

class InteractionService:
    @staticmethod
    async def create_interaction(interaction_in: InteractionCreate, current_user: User) -> Interaction:
        if interaction_in.interaction_type in {"purchase", "review", "positive_review"}:
            raise HTTPException(status_code=400, detail="Sự kiện mua hàng hoặc đánh giá phải được ghi từ nghiệp vụ tương ứng.")
        if not await Product.find_one(Product.product_id == interaction_in.product_id).exists():
            raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm được tương tác.")

        rating_val = interaction_in.rating
        if rating_val is None or rating_val <= 0:
            rating_val = DEFAULT_WEIGHTS.get(interaction_in.interaction_type, 1.0)
            
        interaction_db = Interaction(
            user_id=str(current_user.id),
            product_id=interaction_in.product_id,
            interaction_type=interaction_in.interaction_type,
            rating=rating_val
        )
        await interaction_db.insert()
        return interaction_db

    @staticmethod
    async def get_user_interactions(current_user: User) -> List[Interaction]:
        interactions = await Interaction.find(Interaction.user_id == str(current_user.id)).to_list()
        return interactions

interaction_service = InteractionService()
