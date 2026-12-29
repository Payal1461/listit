"""Request and response shapes for the API."""
from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator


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


class Question(BaseModel):
    field: str
    text_en: str
    text_hi: str


class DraftOut(OrderDraft):
    draft_id: int
    status: str
    next_question: Question | None = None
    read_back_en: str | None = None
    read_back_hi: str | None = None
    ready_to_confirm: bool = False


class DraftAnswer(BaseModel):
    text: str = Field(min_length=1, max_length=500)


class DraftEdit(BaseModel):
    """Direct corrections from the screen. Only the fields you send are changed."""

    customer_name: str | None = Field(default=None, min_length=1, max_length=100)
    items: list[DraftItem] | None = None
    total_amount: int | None = Field(default=None, ge=0)
    amount_paid: int | None = Field(default=None, ge=0)
    due_date: date | None = None


class DraftSummary(BaseModel):
    draft_id: int
    customer_name: str | None
    original_text: str
    missing_fields: list[str]
    next_question_en: str | None
    next_question_hi: str | None
    read_back_hi: str | None
    read_back_en: str | None = None


class DashboardOut(BaseModel):
    to_deliver: list[OrderOut]
    money_due: list[CustomerDue]
    please_confirm: list[DraftSummary]


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=300)


class AskOut(BaseModel):
    intent: str
    answer_en: str
    answer_hi: str
    data: dict = {}


class ReminderRequest(BaseModel):
    """Give exactly one of order_id or customer_name."""

    order_id: int | None = None
    customer_name: str | None = Field(default=None, min_length=1, max_length=100)
    language: Literal["hindi", "hinglish", "english"] = "hindi"
    tone: Literal["polite", "firm"] = "polite"

    @model_validator(mode="after")
    def exactly_one_target(self):
        if (self.order_id is None) == (self.customer_name is None):
            raise ValueError("Give exactly one of order_id or customer_name.")
        return self


class ReminderOut(BaseModel):
    customer_name: str
    amount: int
    message: str
    source: Literal["ai", "template"]


class CustomerPayment(BaseModel):
    customer_name: str = Field(min_length=1, max_length=100)
    amount: int = Field(gt=0)


class AppliedPayment(BaseModel):
    order_id: int
    amount: int


class CustomerPaymentOut(BaseModel):
    customer_name: str
    amount: int
    applied: list[AppliedPayment]
    remaining_balance: int
