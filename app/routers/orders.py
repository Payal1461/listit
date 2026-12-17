from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.services import calculator

router = APIRouter(prefix="/orders", tags=["orders"])


def to_out(order: models.Order) -> schemas.OrderOut:
    paid = calculator.amount_paid(order)
    return schemas.OrderOut(
        id=order.id,
        customer_name=order.customer.name,
        items=[schemas.ItemOut.model_validate(i) for i in order.items],
        total_amount=order.total_amount,
        amount_paid=paid,
        balance=order.total_amount - paid,
        due_date=order.due_date,
        status=order.status,
    )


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


def get_order_or_404(db: Session, order_id: int) -> models.Order:
    order = db.get(models.Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found")
    return order


@router.post("", response_model=schemas.OrderOut, status_code=201)
def create_order(payload: schemas.OrderCreate, db: Session = Depends(get_db)):
    items = [i.model_dump() for i in payload.items]
    total = payload.total_amount
    if total is None:
        total = calculator.items_total(items)
    if total is None:
        raise HTTPException(
            status_code=422,
            detail="Give a total_amount, or a unit_price for every item.",
        )
    if payload.amount_paid > total:
        raise HTTPException(status_code=422, detail="Amount paid is more than the total.")

    customer = get_or_create_customer(db, payload.customer_name)
    order = models.Order(customer_id=customer.id, total_amount=total, due_date=payload.due_date)
    order.items = [models.OrderItem(**i) for i in items]
    if payload.amount_paid:
        order.payments = [models.Payment(amount=payload.amount_paid)]
    db.add(order)
    db.commit()
    db.refresh(order)
    return to_out(order)


@router.get("", response_model=list[schemas.OrderOut])
def list_orders(db: Session = Depends(get_db)):
    orders = db.scalars(select(models.Order).order_by(models.Order.id.desc())).all()
    return [to_out(o) for o in orders]


@router.get("/{order_id}", response_model=schemas.OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    return to_out(get_order_or_404(db, order_id))


@router.post("/{order_id}/payment", response_model=schemas.OrderOut)
def add_payment(order_id: int, payload: schemas.PaymentCreate, db: Session = Depends(get_db)):
    order = get_order_or_404(db, order_id)
    if payload.amount > calculator.balance(order):
        raise HTTPException(status_code=422, detail="Payment is more than the balance due.")
    order.payments.append(models.Payment(amount=payload.amount))
    db.commit()
    db.refresh(order)
    return to_out(order)


@router.post("/{order_id}/deliver", response_model=schemas.OrderOut)
def mark_delivered(order_id: int, db: Session = Depends(get_db)):
    order = get_order_or_404(db, order_id)
    order.status = "delivered"
    db.commit()
    db.refresh(order)
    return to_out(order)
