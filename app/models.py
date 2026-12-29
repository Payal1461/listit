"""Database tables. Money is stored as whole rupees (int)."""
from datetime import date, datetime, timezone

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

from sqlalchemy import event

from app.tenancy import Owned


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Customer(Owned, Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), index=True)
    orders: Mapped[list["Order"]] = relationship(back_populates="customer")


class Order(Owned, Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"))
    total_amount: Mapped[int] = mapped_column(Integer)
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | delivered
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)

    delivered_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    customer: Mapped[Customer] = relationship(back_populates="orders", lazy="joined")
    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="selectin"
    )
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="order", cascade="all, delete-orphan", lazy="selectin"
    )


@event.listens_for(Order.status, "set")
def _note_delivery(order, value, _old, _initiator):
    if value == "delivered" and order.delivered_at is None:
        order.delivered_at = _now()


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    name: Mapped[str] = mapped_column(String(100))
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    unit_price: Mapped[int | None] = mapped_column(Integer, nullable=True)

    order: Mapped[Order] = relationship(back_populates="items")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    amount: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)

    order: Mapped[Order] = relationship(back_populates="payments")


class Draft(Owned, Base):
    """An order the AI has understood but the owner has not confirmed yet."""

    __tablename__ = "drafts"

    id: Mapped[int] = mapped_column(primary_key=True)
    data: Mapped[str] = mapped_column(Text)  # OrderDraft as JSON
    status: Mapped[str] = mapped_column(String(20), default="open")  # open | confirmed | cancelled
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)


class Profile(Base):
    """The seller's own details. One row until login exists."""
    __tablename__ = "profiles"

    owner_id: Mapped[str] = mapped_column(String(128), primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(10), default="")
    business_name: Mapped[str] = mapped_column(String(100), default="")
    business_type: Mapped[str] = mapped_column(String(20), default="other")
    state: Mapped[str] = mapped_column(String(60))


class Debt(Owned, Base):
    __tablename__ = "debts"

    id: Mapped[int] = mapped_column(primary_key=True)
    person: Mapped[str] = mapped_column(String(100))
    amount: Mapped[int] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class ReminderSent(Base):
    """One row per order, channel and day, so a seller is not messaged twice."""
    __tablename__ = "reminders_sent"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"))
    channel: Mapped[str] = mapped_column(String(10))
    day: Mapped[date] = mapped_column(Date)
