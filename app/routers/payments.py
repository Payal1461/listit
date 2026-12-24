from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.services import calculator, queries

router = APIRouter(prefix="/payments", tags=["payments"])


@router.post("", response_model=schemas.CustomerPaymentOut)
def record_customer_payment(payload: schemas.CustomerPayment, db: Session = Depends(get_db)):
    """The customer paid some money. It is applied to their oldest unpaid orders first."""
    matches = queries.find_customers(db, payload.customer_name)
    if not matches:
        raise HTTPException(status_code=404, detail="Customer not found")
    if len(matches) > 1:
        names = ", ".join(c.name for c in matches)
        raise HTTPException(status_code=409, detail=f"More than one customer matches: {names}")
    customer = matches[0]

    orders = sorted(queries.customer_unpaid_orders(customer), key=lambda o: o.id)
    total_due = sum(calculator.balance(o) for o in orders)
    if total_due == 0:
        raise HTTPException(status_code=409, detail=f"{customer.name} has nothing pending.")
    if payload.amount > total_due:
        raise HTTPException(
            status_code=422, detail=f"Payment is more than the balance due (Rs {total_due})."
        )

    left = payload.amount
    applied: list[schemas.AppliedPayment] = []
    for order in orders:
        if left == 0:
            break
        part = min(left, calculator.balance(order))
        order.payments.append(models.Payment(amount=part))
        applied.append(schemas.AppliedPayment(order_id=order.id, amount=part))
        left -= part
    db.commit()
    return schemas.CustomerPaymentOut(
        customer_name=customer.name,
        amount=payload.amount,
        applied=applied,
        remaining_balance=total_due - payload.amount,
    )
