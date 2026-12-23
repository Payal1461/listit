import json
from datetime import date
from pathlib import Path

import pytest

from app.main import app
from app.routers.parse import llm_dependency
from app.services.ai_parser import ParseError, parse_order_text
from evals.scoring import score_case, summarize

TODAY = date(2026, 12, 23)  # a Wednesday


class FakeLLM:
    """Returns pre-written replies, one per call."""

    def __init__(self, *replies):
        self.replies = list(replies)
        self.calls = 0

    def complete_json(self, system, user):
        self.calls += 1
        return self.replies.pop(0)


def reply(**kw):
    base = {
        "customer_name": "Sunita",
        "items": [{"name": "blouse", "quantity": 2, "unit_price": None}],
        "total_amount": None,
        "amount_paid": None,
        "amount_pending": None,
        "due_date": None,
    }
    base.update(kw)
    return json.dumps(base)


def parse(*replies, text="x"):
    return parse_order_text(text, FakeLLM(*replies), today=TODAY)


def test_pending_amount_becomes_total():
    d = parse(reply(amount_pending=300, due_date="2026-12-25"))
    assert d.total_amount == 300 and d.amount_paid == 0
    assert d.due_date == date(2026, 12, 25)
    assert d.missing_fields == []


def test_pending_plus_paid_gives_total():
    d = parse(reply(amount_pending=400, amount_paid=200))
    assert d.total_amount == 600 and d.amount_paid == 200


def test_total_calculated_from_unit_prices_by_code():
    items = [{"name": "dupatta", "quantity": 4, "unit_price": 160}]
    d = parse(reply(items=items))
    assert d.total_amount == 640


def test_missing_fields_are_reported():
    d = parse(reply(customer_name=None, items=[]))
    assert d.missing_fields == ["customer_name", "items", "total_amount"]


def test_past_date_is_dropped_and_flagged():
    d = parse(reply(amount_pending=100, due_date="2026-12-01"))
    assert d.due_date is None and "due_date" in d.missing_fields


def test_garbage_date_is_dropped():
    d = parse(reply(amount_pending=100, due_date="Friday"))
    assert d.due_date is None


def test_paid_more_than_total_is_flagged():
    d = parse(reply(total_amount=100, amount_paid=500))
    assert "amount_paid" in d.missing_fields


def test_quantity_defaults_to_one():
    d = parse(reply(items=[{"name": "cake", "quantity": None}], amount_pending=700))
    assert d.items[0].quantity == 1


def test_retries_once_on_bad_json():
    llm = FakeLLM("not json at all", reply(amount_pending=300))
    d = parse_order_text("x", llm, today=TODAY)
    assert llm.calls == 2 and d.total_amount == 300


def test_gives_up_after_two_bad_replies():
    with pytest.raises(ParseError):
        parse("nope", "still nope")


def test_parse_endpoint(client):
    app.dependency_overrides[llm_dependency] = lambda: FakeLLM(reply(amount_pending=300))
    try:
        r = client.post("/orders/parse", json={"text": "Sunita ko do blouse, 300 baaki"})
    finally:
        app.dependency_overrides.pop(llm_dependency, None)
    assert r.status_code == 200
    body = r.json()
    assert body["customer_name"] == "Sunita" and body["total_amount"] == 300


def test_parse_endpoint_rejects_empty_text(client):
    app.dependency_overrides[llm_dependency] = lambda: FakeLLM()
    try:
        r = client.post("/orders/parse", json={"text": ""})
    finally:
        app.dependency_overrides.pop(llm_dependency, None)
    assert r.status_code == 422


def test_parse_endpoint_without_api_key_says_so(client, monkeypatch):
    monkeypatch.setattr("app.config.GEMINI_API_KEY", "")
    r = client.post("/orders/parse", json={"text": "Sunita ko do blouse"})
    assert r.status_code == 503
    assert "GEMINI_API_KEY" in r.json()["detail"]


# ---- the eval set itself ----

EVAL = json.loads(Path("evals/eval_set.json").read_text(encoding="utf-8"))


def test_eval_set_is_big_and_clean():
    cases = EVAL["cases"]
    assert len(cases) >= 40
    assert len({c["id"] for c in cases}) == len(cases)
    for c in cases:
        if c["expected"]["due_date"]:
            assert date.fromisoformat(c["expected"]["due_date"]) >= TODAY


def test_scorer_gives_100_percent_to_a_perfect_ai():
    """A pretend AI that returns exactly the expected answers must score 100%."""
    results = []
    for c in EVAL["cases"]:
        e = c["expected"]
        raw = reply(
            customer_name=e["customer_name"][0] if e["customer_name"] else None,
            items=[{"name": i["name"][0], "quantity": i["quantity"]} for i in e["items"]],
            total_amount=e["total_amount"],
            amount_paid=e["amount_paid"],
            due_date=e["due_date"],
        )
        draft = parse_order_text(c["text"], FakeLLM(raw), today=TODAY)
        results.append({"id": c["id"], "scores": score_case(e, draft)})
    assert summarize(results)["exact_match"] == 1.0


def test_scorer_catches_a_wrong_answer():
    c = EVAL["cases"][0]
    wrong = reply(amount_pending=999, due_date="2026-12-25")
    draft = parse_order_text(c["text"], FakeLLM(wrong), today=TODAY)
    assert score_case(c["expected"], draft)["total_amount"] is False
