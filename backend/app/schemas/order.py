from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, field_validator

RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]

class OrderItemCreate(BaseModel):
    product_id: RequiredText
    quantity: int = Field(gt=0)
    size: str = ""
    color: str = ""

class OrderPricingRequest(BaseModel):
    items: list[OrderItemCreate] = Field(min_length=1)
    voucher_code: str | None = None
    shipping_id: Literal["vnexpress", "fast", "express"] | None = None
    shipping_method: str | None = None

class OrderQuote(BaseModel):
    subtotal: int
    shipping_fee: int
    discount_amount: int
    total_amount: int
    item_prices: list[int]
    voucher_code: str | None = None
    voucher_warning: str | None = None

class OrderCreate(OrderPricingRequest):
    customer_name: RequiredText
    customer_phone: RequiredText
    customer_address: RequiredText
    payment_method: Literal["COD", "BANK_TRANSFER", "VNPAY", "MOMO"]
    expected_total: int | None = Field(default=None, ge=0)

    @field_validator("payment_method", mode="before")
    @classmethod
    def normalize_payment_method(cls, value: object) -> object:
        return value.strip().upper() if isinstance(value, str) else value

class OrderPaymentStatusUpdate(BaseModel):
    payment_status: Literal["paid", "unpaid", "refunded"]
    transaction_id: str | None = None
    payment_note: str | None = None
