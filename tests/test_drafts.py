import json
from datetime import date, timedelta

import pytest

from app.main import app
from app.routers.parse import llm_dependency


class FakeLLM:
    def __init__(self, *replies):
        self.replies = list(replies)

    def complete_json(self, system, user):
        return self.replies.pop(0)


def reply(**kw):
    base = {
        "customer_name": None,
        "items": [],
        "total_amount": None,
        "amount_paid": None,
        "amount_pending": None,
        "due_date": None,
    }
    base.update(kw)
    return json.dumps(base)


BLOUSE = [{"name": "blouse", "quantity": 2, "unit_price": None}]


@pytest.fixture()
def use_llm():
    def _use(*replies):
        app.dependency_overrides[llm_dependency] = lambda: FakeLLM(*replies)

    yield _use
    app.dependency_overrides.pop(llm_dependency, None)


def parse(client, use_llm, *replies, text="some order"):
    use_llm(*replies)
    return client.post("/orders/parse", json={"text": text}).json()


def test_complete_order_is_ready_and_has_read_back(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE, amount_pending=300))
    assert d["ready_to_confirm"] is True
    assert d["next_question"] is None
    assert "Sunita" in d["read_back_hi"] and "₹300" in d["read_back_hi"]
    assert "Is this correct?" in d["read_back_en"]


def test_missing_customer_triggers_question(client, use_llm):
    d = parse(client, use_llm, reply(items=BLOUSE, amount_pending=300))
    assert d["ready_to_confirm"] is False
    assert d["next_question"]["field"] == "customer_name"
    assert d["read_back_hi"] is None


def test_questions_are_asked_in_order(client, use_llm):
    d = parse(client, use_llm, reply())
    assert d["next_question"]["field"] == "customer_name"
    assert d["missing_fields"] == ["customer_name", "items", "total_amount"]


def test_answer_fills_missing_detail_then_ready(client, use_llm):
    d = parse(client, use_llm, reply(items=BLOUSE, amount_pending=300))
    use_llm(reply(customer_name="Sunita"))
    r = client.post(f"/drafts/{d['draft_id']}/answer", json={"text": "Sunita"}).json()
    assert r["customer_name"] == "Sunita"
    assert r["ready_to_confirm"] is True


def test_answer_never_overwrites_known_details(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE))
    use_llm(reply(customer_name="Hacker", items=[{"name": "x", "quantity": 9}], total_amount=500))
    r = client.post(f"/drafts/{d['draft_id']}/answer", json={"text": "500"}).json()
    assert r["customer_name"] == "Sunita"
    assert r["items"][0]["name"] == "blouse"
    assert r["total_amount"] == 500


def test_cannot_confirm_incomplete_draft(client, use_llm):
    d = parse(client, use_llm, reply(items=BLOUSE, amount_pending=300))
    r = client.post(f"/drafts/{d['draft_id']}/confirm")
    assert r.status_code == 400
    assert "customer_name" in r.json()["detail"]
    assert client.get("/orders").json() == []  # nothing was saved


def test_confirm_saves_order_once(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE, amount_pending=300,
                                      amount_paid=100, due_date=(date.today() + timedelta(days=5)).isoformat()))
    r = client.post(f"/drafts/{d['draft_id']}/confirm")
    assert r.status_code == 201
    assert r.json()["total_amount"] == 400 and r.json()["balance"] == 300
    assert len(client.get("/orders").json()) == 1
    # a second confirm must not create a duplicate
    assert client.post(f"/drafts/{d['draft_id']}/confirm").status_code == 409
    assert len(client.get("/orders").json()) == 1


def test_please_confirm_card_lists_open_drafts_only(client, use_llm):
    a = parse(client, use_llm, reply(items=BLOUSE, amount_pending=300))  # incomplete
    b = parse(client, use_llm, reply(customer_name="Ravi", items=BLOUSE, amount_pending=500))
    dash = client.get("/dashboard").json()
    assert len(dash["please_confirm"]) == 2
    first = next(x for x in dash["please_confirm"] if x["draft_id"] == a["draft_id"])
    assert first["next_question_hi"]

    client.post(f"/drafts/{b['draft_id']}/confirm")
    client.post(f"/drafts/{a['draft_id']}/cancel")
    dash = client.get("/dashboard").json()
    assert dash["please_confirm"] == []
    assert [o["customer_name"] for o in dash["to_deliver"]] == ["Ravi"]


def test_edit_fixes_a_wrong_name_without_ai(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunta", items=BLOUSE, amount_pending=300))
    r = client.patch(f"/drafts/{d['draft_id']}", json={"customer_name": "Sunita"}).json()
    assert r["customer_name"] == "Sunita" and r["ready_to_confirm"] is True


def test_edit_can_complete_a_draft(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE))
    r = client.patch(f"/drafts/{d['draft_id']}", json={"total_amount": 300}).json()
    assert r["ready_to_confirm"] is True


def test_edit_rejects_past_due_date(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE, amount_pending=300))
    r = client.patch(f"/drafts/{d['draft_id']}", json={"due_date": "2020-01-01"})
    assert r.status_code == 422


def test_paid_more_than_total_asks_again(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE,
                                      total_amount=100, amount_paid=500))
    assert d["next_question"]["field"] == "amount_paid"
    use_llm(reply(amount_paid=50))
    r = client.post(f"/drafts/{d['draft_id']}/answer", json={"text": "50 mile"}).json()
    assert r["amount_paid"] == 50 and r["ready_to_confirm"] is True


def test_cancelled_draft_cannot_be_confirmed(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE, amount_pending=300))
    client.post(f"/drafts/{d['draft_id']}/cancel")
    assert client.post(f"/drafts/{d['draft_id']}/confirm").status_code == 409


def test_unknown_draft_is_404(client):
    assert client.get("/drafts/999").status_code == 404


def test_bad_due_date_asks_but_does_not_block_saving(client, use_llm):
    d = parse(client, use_llm, reply(customer_name="Sunita", items=BLOUSE,
                                      amount_pending=300, due_date="2020-01-01"))
    assert d["due_date"] is None
    assert d["next_question"]["field"] == "due_date"  # still asked
    assert d["ready_to_confirm"] is True  # but optional
    assert client.post(f"/drafts/{d['draft_id']}/confirm").status_code == 201
