"""Lets the seller see whether automatic reminders are on, and send one now."""
import time
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Profile
from app.services import notify
from app.tenancy import current_owner

router = APIRouter(prefix="/notify", tags=["notify"])

_last_test: dict[str, float] = {}


def _phone(db: Session) -> str:
    profile = db.get(Profile, current_owner.get())
    return profile.phone if profile else ""


@router.get("")
def status(db: Session = Depends(get_db)):
    return {"channels": notify.channels() if notify.allowed(_phone(db)) else []}


@router.post("/now")
def send_now(db: Session = Depends(get_db)):
    phone = _phone(db)
    if not notify.channels() or not notify.allowed(phone):
        raise HTTPException(409, "Automatic reminders are not set up for your mobile number.")
    if time.time() - _last_test.get(current_owner.get(), 0) < 60:
        raise HTTPException(429, "Please wait a minute before sending again.")
    today = datetime.now(notify.INDIA).date()
    if not notify.due_orders(db, today):
        raise HTTPException(404, "Nothing is due today or tomorrow.")
    _last_test[current_owner.get()] = time.time()
    sent = notify.remind_owner(db, phone, today, only_new=False)
    if not sent:
        raise HTTPException(502, "The message could not be sent. Check the server log.")
    return {"sent": sent}
