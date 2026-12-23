"""Request and response shapes for the API."""
from datetime import date

from pydantic import BaseModel, Field


class ItemIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    quantity: int = Field(default=1, ge=1)
    unit_price: int | None = Field(default=None, ge=0)


class OrderCreate(BaseModel):
    customer_name: str = Field(min_length=1, max_length=100)
    items: list[ItemIn] = Field(min_length=1)
    # Optional: use when the owner states a total ("300 pending") instead of item prices
    total_amount: int | None = Field(default=None, ge=0)
    due_date: date | None = None
    amount_paid: int = Field(default=0, ge=0)  # advance paid at order time


class PaymentCreate(BaseModel):
    amount: int = Field(gt=0)


class ItemOut(BaseModel):
    name: str
    quantity: int
    unit_price: int | None

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    customer_name: str
    items: list[ItemOut]
    total_amount: int
    amount_paid: int
    balance: int
    due_date: date | None
    status: str


class CustomerDue(BaseModel):
    customer_name: str
    total_balance: int
    order_ids: list[int]


class DashboardOut(BaseModel):
    to_deliver: list[OrderOut]
    money_due: list[CustomerDue]
    # Filled in a later commit, once AI drafts exist
    please_confirm: list[dict] = []


class ParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


class DraftItem(BaseModel):
    name: str
    quantity: int = 1
    unit_price: int | None = None


class OrderDraft(BaseModel):
    """What the AI understood. Nothing is saved until the owner confirms (next commit)."""

    original_text: str
    customer_name: str | None = None
    items: list[DraftItem] = []
    total_amount: int | None = None
    amount_paid: int = 0
    due_date: date | None = None
    # Required details that are still unknown or doubtful
    missing_fields: list[str] = []
