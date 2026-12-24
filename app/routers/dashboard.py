from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.routers.orders import to_out
from app.services import drafts, queries

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard", response_model=schemas.DashboardOut)
def dashboard(db: Session = Depends(get_db)):
    orders = db.scalars(select(models.Order)).all()

    # To Deliver: pending orders, earliest due date first (no date goes last)
    pending = [o for o in orders if o.status == "pending"]
    pending.sort(key=lambda o: (o.due_date is None, o.due_date, o.id))

    money_due = queries.money_due_by_customer(db)

    open_drafts = db.scalars(
        select(models.Draft).where(models.Draft.status == "open").order_by(models.Draft.id.desc())
    ).all()

    return schemas.DashboardOut(
        to_deliver=[to_out(o) for o in pending],
        money_due=[schemas.CustomerDue(**e) for e in money_due],
        please_confirm=[drafts.to_summary(d) for d in open_drafts],
    )
