from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models
from app.database import get_db

router = APIRouter(prefix="/history", tags=["history"])


@router.get("")
def history(db: Session = Depends(get_db)):
    """Every saved order, newest first, with what happened and when (UTC)."""
    orders = db.scalars(select(models.Order).order_by(models.Order.created_at.desc()).limit(200))
    result = []
    for o in orders:
        events = [("Order saved", o.created_at)]
        events += [(f"Received ₹{p.amount}", p.created_at) for p in o.payments]
        if o.delivered_at:
            events.append(("Delivered", o.delivered_at))
        result.append({
            "customer": o.customer.name,
            "items": ", ".join(f"{i.name} ×{i.quantity}" for i in o.items),
            "lines": [{"name": i.name, "quantity": i.quantity} for i in o.items],
            "delivered": o.status == "delivered",
            "total": o.total_amount,
            "balance": o.total_amount - sum(p.amount for p in o.payments),
            "events": [{"what": w, "at": t.isoformat()[:19] + "Z"} for w, t in sorted(events, key=lambda e: e[1])],
        })
    return result
