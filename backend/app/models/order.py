from pydantic import BaseModel, Field
from beanie import Document, PydanticObjectId
from pymongo import ASCENDING, IndexModel
from typing import List
from datetime import datetime

class ReservedVariant(BaseModel):
    sku: str | None = None
    size: str | None = None
    color: str | None = None


class OrderItem(BaseModel):
    product_id: str
    product_name: str = "Sản phẩm"
    quantity: int
    price: float
    size: str = ""
    color: str = ""
    image_url: str = ""
    is_reviewed: bool = False
    inventory_product_id: PydanticObjectId | None = None
    reserved_variant: ReservedVariant | None = None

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
    voucher_id: PydanticObjectId | None = None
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
    guest_access_hash: str | None = Field(default=None, exclude=True)
    checkout_key: str | None = Field(default=None, exclude=True)
    checkout_payload_hash: str | None = Field(default=None, exclude=True)
    is_reviewed: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Settings:
        name = "orders"
        indexes = [
            [("user_id", 1), ("created_at", -1)],
            [("status", 1), ("created_at", -1)],
            "customer_phone",
            [("created_at", -1)],
            IndexModel(
                [("checkout_key", ASCENDING)],
                name="uq_order_checkout_key",
                unique=True,
                partialFilterExpression={"checkout_key": {"$type": "string"}},
            ),
        ]
