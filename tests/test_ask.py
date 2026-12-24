import pytest

from app.main import app
from app.routers.parse import llm_dependency
from tests.fakes import FakeLLM


@pytest.fixture()
def ask(client):
    def _ask(reply, question="q"):
        app.dependency_overrides[llm_dependency] = lambda: FakeLLM(reply)
        try:
            return client.post("/ask", json={"question": question})
        finally:
            app.dependency_overrides.pop(llm_dependency, None)

    return _ask


def add_order(client, name, total, paid=0, due=None, item="blouse", qty=2):
    body = {"customer_name": name, "items": [{"name": item, "quantity": qty}],
            "total_amount": total, "amount_paid": paid}
    if due:
        body["due_date"] = due
    return client.post("/orders", json=body).json()


def test_who_owes_me_money(client, ask):
    add_order(client, "Sunita", 300)
    add_order(client, "Ravi", 500, paid=100)
    r = ask({"intent": "money_due_all"}).json()
    assert r["intent"] == "money_due_all"
    assert r["data"]["total"] == 700  # 300 + 400, calculated by code
    assert r["answer_en"].index("Ravi") < r["answer_en"].index("Sunita")  # biggest first
    assert "₹700" in r["answer_hi"]


def test_nobody_owes(client, ask):
    r = ask({"intent": "money_due_all"}).json()
    assert "Nobody owes" in r["answer_en"]


def test_one_customer_balance_across_orders(client, ask):
    add_order(client, "Sunita", 300)
    add_order(client, "Sunita", 200, paid=50)
    r = ask({"intent": "customer_balance", "customer_name": "sunita"}).json()
    assert r["data"]["balance"] == 450


def test_customer_with_nothing_pending(client, ask):
    add_order(client, "Sunita", 300, paid=300)
    r = ask({"intent": "customer_balance", "customer_name": "Sunita"}).json()
    assert "nothing pending" in r["answer_en"]


def test_unknown_customer_is_said_plainly(client, ask):
    r = ask({"intent": "customer_balance", "customer_name": "Zed"}).json()
    assert "couldn't find" in r["answer_en"]


def test_two_matching_customers_asks_which(client, ask):
    add_order(client, "Sunita Sharma", 300)
    add_order(client, "Sunita Verma", 300)
    r = ask({"intent": "customer_balance", "customer_name": "Sunita"}).json()
    assert "Which one" in r["answer_en"]
    assert len(r["data"]["candidates"]) == 2


def test_deliveries_on_a_date(client, ask):
    add_order(client, "Sunita", 300, due="2027-01-05")
    add_order(client, "Ravi", 500, due="2027-01-06")
    r = ask({"intent": "deliveries", "date": "2027-01-05"}).json()
    assert "Sunita" in r["answer_en"] and "Ravi" not in r["answer_en"]
    assert "5 Jan" in r["answer_en"]


def test_deliveries_without_date_lists_all_pending(client, ask):
    add_order(client, "Sunita", 300, due="2027-01-05")
    done = add_order(client, "Ravi", 500)
    client.post(f"/orders/{done['id']}/deliver")
    r = ask({"intent": "deliveries", "date": None}).json()
    assert "1 order" in r["answer_en"] and "Ravi" not in r["answer_en"]


def test_bad_date_from_ai_is_ignored(client, ask):
    add_order(client, "Sunita", 300, due="2027-01-05")
    r = ask({"intent": "deliveries", "date": "Friday"}).json()
    assert "1 order" in r["answer_en"]


def test_unknown_question_and_invented_intent_are_safe(client, ask):
    assert ask({"intent": "unknown"}).json()["intent"] == "unknown"
    r = ask({"intent": "delete_everything"}).json()
    assert r["intent"] == "unknown"


def test_bad_ai_reply_gives_502(client):
    app.dependency_overrides[llm_dependency] = lambda: FakeLLM("nope", "nope")
    try:
        r = client.post("/ask", json={"question": "q"})
    finally:
        app.dependency_overrides.pop(llm_dependency, None)
    assert r.status_code == 502
