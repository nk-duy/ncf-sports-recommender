from pydantic import BaseModel, Field
from beanie import Document
from typing import List
from datetime import datetime

class OrderItem(BaseModel):
    product_id: str
    product_name: str = "Sản phẩm"
    quantity: int
    price: float
    size: str = ""
    color: str = ""
    image_url: str = ""
    is_reviewed: bool = False

class Order(Document):
    customer_name: str
    customer_phone: str
    customer_address: str
    payment_method: str
    items: List[OrderItem]
    total_amount: float
    shipping_fee: float = 0.0
    subtotal: float = 0.0
    voucher_code: str | None = None
    discount_amount: float = 0.0
    status: str = "pending"
    rejection_reason: str | None = None
    tracking_code: str | None = None
    carrier: str | None = None
    shipping_method: str | None = None
    payment_status: str = "unpaid"  # "unpaid", "paid", "refunded"
    paid_at: datetime | None = None
    payment_reference: str | None = None
    transaction_id: str | None = None
    payment_note: str | None = None
    user_id: str | None = None
    is_reviewed: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "orders"
        indexes = [
            [("user_id", 1), ("created_at", -1)],
            [("status", 1), ("created_at", -1)],
            "customer_phone",
            [("created_at", -1)]
        ]
