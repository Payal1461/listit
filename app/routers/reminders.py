from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.routers.parse import llm_dependency
from app.services import calculator, queries
from app.services.llm import LLMClient
from app.services.reminders import draft_reminder

router = APIRouter(prefix="/reminders", tags=["reminders"])


def _items_text(orders: list[models.Order]) -> str:
    names: list[str] = []
    for o in orders:
        for i in o.items:
            if i.name not in names:
                names.append(i.name)
    text = ", ".join(names[:3])
    return text + ("..." if len(names) > 3 else "")


@router.post("/draft", response_model=schemas.ReminderOut)
def draft(
    payload: schemas.ReminderRequest,
    llm: LLMClient = Depends(llm_dependency),
    db: Session = Depends(get_db),
):
    """Write a reminder the owner can copy and send herself. Nothing is sent by the app."""
    if payload.order_id is not None:
        order = db.get(models.Order, payload.order_id)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found")
        name, orders = order.customer.name, [order]
    else:
        matches = queries.find_customers(db, payload.customer_name)
        if not matches:
            raise HTTPException(status_code=404, detail="Customer not found")
        if len(matches) > 1:
            names = ", ".join(c.name for c in matches)
            raise HTTPException(status_code=409, detail=f"More than one customer matches: {names}")
        name = matches[0].name
        orders = queries.customer_unpaid_orders(matches[0])

    orders = [o for o in orders if calculator.balance(o) > 0]
    amount = sum(calculator.balance(o) for o in orders)
    if amount <= 0:
        raise HTTPException(status_code=409, detail=f"{name} has nothing pending.")

    facts = {"name": name, "amount": amount, "items": _items_text(orders)}
    return draft_reminder(facts, payload.language, payload.tone, llm)
