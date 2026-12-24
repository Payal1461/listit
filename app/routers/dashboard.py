from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.routers.orders import to_out
from app.services import calculator, drafts

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=schemas.DashboardOut)
def dashboard(db: Session = Depends(get_db)):
    orders = db.scalars(select(models.Order)).all()

    # To Deliver: pending orders, earliest due date first (no date goes last)
    pending = [o for o in orders if o.status == "pending"]
    pending.sort(key=lambda o: (o.due_date is None, o.due_date, o.id))

    # Money Due: unpaid balances grouped by customer, biggest first
    by_customer: dict[str, dict] = {}
    for o in orders:
        bal = calculator.balance(o)
        if bal > 0:
            entry = by_customer.setdefault(
                o.customer.name,
                {"customer_name": o.customer.name, "total_balance": 0, "order_ids": []},
            )
            entry["total_balance"] += bal
            entry["order_ids"].append(o.id)
    money_due = sorted(by_customer.values(), key=lambda e: -e["total_balance"])

    open_drafts = db.scalars(
        select(models.Draft).where(models.Draft.status == "open").order_by(models.Draft.id.desc())
    ).all()

    return schemas.DashboardOut(
        to_deliver=[to_out(o) for o in pending],
        money_due=[schemas.CustomerDue(**e) for e in money_due],
        please_confirm=[drafts.to_summary(d) for d in open_drafts],
    )
