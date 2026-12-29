"""Automatic delivery-date reminders to the SELLER, by SMS and WhatsApp (through Twilio).

Off until the TWILIO_ values and NOTIFY_PHONES are set in .env. Only numbers listed in
NOTIFY_PHONES are ever messaged, so a stranger who signs up cannot use your account.
"""
import asyncio
import logging
import os
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import httpx
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app import config, models  # noqa: F401  (config loads .env)
from app.database import SessionLocal
from app.tenancy import current_owner

log = logging.getLogger("uvicorn.error")
INDIA = ZoneInfo("Asia/Kolkata")
CHECK_EVERY = 30 * 60  # seconds


def _env(name: str) -> str:
    return os.getenv(name, "").strip().strip("\"'")


def channels() -> list[str]:
    if not (_env("TWILIO_ACCOUNT_SID") and _env("TWILIO_AUTH_TOKEN") and _env("NOTIFY_PHONES")):
        return []
    return [c for c, key in (("sms", "TWILIO_SMS_FROM"), ("whatsapp", "TWILIO_WHATSAPP_FROM")) if _env(key)]


def allowed(phone: str) -> bool:
    return bool(phone) and phone in [p.strip() for p in _env("NOTIFY_PHONES").split(",")]


def send(channel: str, phone: str, body: str) -> None:
    sid = _env("TWILIO_ACCOUNT_SID")
    prefix = "whatsapp:" if channel == "whatsapp" else ""
    sender = _env("TWILIO_WHATSAPP_FROM" if channel == "whatsapp" else "TWILIO_SMS_FROM")
    reply = httpx.post(
        f"https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json",
        auth=(sid, _env("TWILIO_AUTH_TOKEN")),
        data={"From": prefix + sender.removeprefix("whatsapp:"), "To": f"{prefix}+91{phone}", "Body": body},
        timeout=15,
    )
    reply.raise_for_status()


def due_orders(db: Session, today) -> list[models.Order]:
    """The current owner's undelivered orders due today or tomorrow."""
    return list(db.scalars(
        select(models.Order)
        .where(models.Order.status == "pending",
               models.Order.due_date.between(today, today + timedelta(days=1)))
        .order_by(models.Order.due_date, models.Order.id)
    ))


def message(orders: list[models.Order], today) -> str:
    lines = [
        f"{o.customer.name}: " + ", ".join(f"{i.quantity} {i.name}" for i in o.items)
        + (" - today" if o.due_date == today else " - tomorrow")
        for o in orders
    ]
    return "ListIt: deliver soon\n" + "\n".join(lines)


def remind_owner(db: Session, phone: str, today, only_new: bool = True) -> list[str]:
    """Message one seller on every channel. Returns the channels that accepted it."""
    orders = due_orders(db, today)
    done = []
    for channel in channels():
        pending = orders
        if only_new:
            sent = set(db.scalars(select(models.ReminderSent.order_id).where(
                models.ReminderSent.channel == channel, models.ReminderSent.day == today)))
            pending = [o for o in orders if o.id not in sent]
        if not pending:
            continue
        try:
            send(channel, phone, message(pending, today))
        except httpx.HTTPError as error:
            log.warning("Reminder by %s failed: %s", channel, error)
            continue
        db.add_all([models.ReminderSent(order_id=o.id, channel=channel, day=today) for o in pending])
        db.commit()
        done.append(channel)
    return done


def check_all(now: datetime | None = None) -> None:
    """Go through every seller. Messages are sent only between 8 am and 8 pm, India time."""
    now = now or datetime.now(INDIA)
    if not 8 <= now.hour < 20:
        return
    with SessionLocal() as db:
        sellers = db.execute(text("SELECT owner_id, phone FROM profiles")).all()
    for owner, phone in sellers:
        if not allowed(phone):
            continue
        token = current_owner.set(owner)
        try:
            with SessionLocal() as db:
                remind_owner(db, phone, now.date())
        finally:
            current_owner.reset(token)


async def run_forever() -> None:
    while True:
        try:
            await asyncio.to_thread(check_all)
        except Exception:
            log.exception("Reminder check failed")
        await asyncio.sleep(CHECK_EVERY)
