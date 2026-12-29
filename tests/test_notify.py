from datetime import datetime, timedelta

import pytest
from sqlalchemy.orm import sessionmaker

from app.services import notify


@pytest.fixture
def sent(monkeypatch):
    for name in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_SMS_FROM", "TWILIO_WHATSAPP_FROM"):
        monkeypatch.setenv(name, "x")
    monkeypatch.setenv("NOTIFY_PHONES", "9876543210")
    messages = []
    monkeypatch.setattr(notify, "send", lambda *args: messages.append(args))
    return messages


def add(client, name, days):
    due = (datetime.now(notify.INDIA).date() + timedelta(days=days)).isoformat()
    client.post("/orders", json={"customer_name": name, "items": [{"name": "blouse", "quantity": 2}],
                                 "total_amount": 300, "due_date": due})


def profile(client, phone="9876543210"):
    client.put("/profile", json={"name": "Payal", "state": "Delhi", "phone": phone})


def test_seller_is_messaged_once_on_both_channels(client, sent, monkeypatch):
    from app.database import get_db
    from app.main import app

    db = next(app.dependency_overrides.get(get_db, get_db)())
    monkeypatch.setattr(notify, "SessionLocal", sessionmaker(bind=db.get_bind()))
    profile(client)
    add(client, "Sunita", 1)
    add(client, "Later", 9)
    noon = datetime.now(notify.INDIA).replace(hour=12)

    notify.check_all(noon.replace(hour=23))
    assert sent == []  # not at night
    notify.check_all(noon)
    notify.check_all(noon)

    assert [m[0] for m in sent] == ["sms", "whatsapp"]
    assert "Sunita: 2 blouse - tomorrow" in sent[0][2]
    assert "Later" not in sent[0][2]


def test_unlisted_number_is_never_messaged(client, sent):
    profile(client, "9000000000")
    add(client, "Sunita", 0)
    assert client.get("/notify").json() == {"channels": []}
    assert client.post("/notify/now").status_code == 409
    assert sent == []


def test_send_now(client, sent):
    profile(client)
    add(client, "Sunita", 0)
    assert client.post("/notify/now").json() == {"sent": ["sms", "whatsapp"]}
    assert client.post("/notify/now").status_code == 429
