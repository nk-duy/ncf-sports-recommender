from beanie import Document, Indexed
from pydantic import Field
from typing import Optional
from datetime import datetime

class Interaction(Document):
    user_id: Indexed(str)
    product_id: Indexed(str)
    interaction_type: str = Field(..., description="Loại tương tác (view, click, add_to_cart, purchase)")
    rating: Optional[float] = None # Dành cho trường hợp rating
    order_id: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "interactions"
        indexes = [
            [("user_id", 1), ("timestamp", -1)],
            [("product_id", 1), ("interaction_type", 1)],
        ]
