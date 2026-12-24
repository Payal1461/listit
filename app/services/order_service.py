"""Shared logic for saving a real order."""
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models


def get_or_create_customer(db: Session, name: str) -> models.Customer:
    clean = " ".join(name.split())
    customer = db.scalar(
        select(models.Customer).where(func.lower(models.Customer.name) == clean.lower())
    )
    if customer is None:
        customer = models.Customer(name=clean)
        db.add(customer)
        db.flush()
    return customer


def create_order_record(
    db: Session,
    *,
    customer_name: str,
    items: list[dict],
    total_amount: int,
    amount_paid: int,
    due_date: date | None,
) -> models.Order:
    customer = get_or_create_customer(db, customer_name)
    order = models.Order(customer_id=customer.id, total_amount=total_amount, due_date=due_date)
    order.items = [models.OrderItem(**i) for i in items]
    if amount_paid:
        order.payments = [models.Payment(amount=amount_paid)]
    db.add(order)
    db.commit()
    db.refresh(order)
    return order
