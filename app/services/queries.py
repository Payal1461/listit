"""Plain database questions the owner can ask. No AI-written SQL anywhere."""
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models
from app.services import calculator


def money_due_by_customer(db: Session) -> list[dict]:
    """Unpaid balances grouped by customer, biggest first."""
    by_customer: dict[str, dict] = {}
    for o in db.scalars(select(models.Order).order_by(models.Order.id)).all():
        bal = calculator.balance(o)
        if bal > 0:
            entry = by_customer.setdefault(
                o.customer.name,
                {"customer_name": o.customer.name, "total_balance": 0, "order_ids": []},
            )
            entry["total_balance"] += bal
            entry["order_ids"].append(o.id)
    return sorted(by_customer.values(), key=lambda e: -e["total_balance"])


def find_customers(db: Session, query: str) -> list[models.Customer]:
    """Exact (ignoring case) match wins; otherwise any name containing the query."""
    q = " ".join(query.split()).casefold()
    customers = db.scalars(select(models.Customer)).all()
    exact = [c for c in customers if c.name.casefold() == q]
    if exact:
        return exact
    return [c for c in customers if q in c.name.casefold() or c.name.casefold() in q]


def customer_unpaid_orders(customer: models.Customer) -> list[models.Order]:
    return [o for o in customer.orders if calculator.balance(o) > 0]


def pending_deliveries(db: Session, on: date | None = None) -> list[models.Order]:
    orders = db.scalars(select(models.Order).where(models.Order.status == "pending")).all()
    if on is not None:
        orders = [o for o in orders if o.due_date == on]
    return sorted(orders, key=lambda o: (o.due_date is None, o.due_date, o.id))
