"""All money maths lives here, in plain code. The AI never calculates totals."""
from app.models import Order


def items_total(items: list[dict]) -> int | None:
    """Sum quantity * unit_price. Returns None if any item has no price."""
    if not items or any(i.get("unit_price") is None for i in items):
        return None
    return sum(i["quantity"] * i["unit_price"] for i in items)


def amount_paid(order: Order) -> int:
    return sum(p.amount for p in order.payments)


def balance(order: Order) -> int:
    return order.total_amount - amount_paid(order)
