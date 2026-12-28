"""Money the seller has to pay others. Kept apart from money to receive."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models
from app.database import get_db

router = APIRouter(prefix="/debts", tags=["debts"])


class DebtIn(BaseModel):
    person: str = Field(min_length=1, max_length=100)
    amount: int = Field(gt=0, le=10_000_000)


@router.get("")
def open_debts(db: Session = Depends(get_db)):
    rows = db.scalars(select(models.Debt).where(models.Debt.paid_at.is_(None)).order_by(models.Debt.id.desc()))
    return [{"id": d.id, "person": d.person, "amount": d.amount} for d in rows]


@router.post("", status_code=201)
def add_debt(data: DebtIn, db: Session = Depends(get_db)):
    debt = models.Debt(person=data.person.strip(), amount=data.amount)
    db.add(debt)
    db.commit()
    return {"id": debt.id}


@router.post("/{debt_id}/paid")
def mark_paid(debt_id: int, db: Session = Depends(get_db)):
    debt = db.scalar(select(models.Debt).where(models.Debt.id == debt_id))
    if not debt:
        raise HTTPException(404, "Not found")
    debt.paid_at = models._now()
    db.commit()
    return {"id": debt.id}
