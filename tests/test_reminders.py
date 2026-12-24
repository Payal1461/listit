import pytest

from app.main import app
from app.routers.parse import llm_dependency
from tests.fakes import DownLLM, FakeLLM


@pytest.fixture()
def remind(client):
    def _remind(llm, **body):
        app.dependency_overrides[llm_dependency] = lambda: llm
        try:
            return client.post("/reminders/draft", json=body)
        finally:
            app.dependency_overrides.pop(llm_dependency, None)

    return _remind


def add_order(client, name="Sunita", total=300, paid=0):
    return client.post("/orders", json={
        "customer_name": name, "items": [{"name": "blouse", "quantity": 2}],
        "total_amount": total, "amount_paid": paid,
    }).json()


def test_good_ai_message_is_used(client, remind):
    add_order(client)
    llm = FakeLLM({"message": "नमस्ते सुनीता जी, ₹300 बाकी है। धन्यवाद!"})
    r = remind(llm, customer_name="Sunita").json()
    assert r["source"] == "ai" and r["amount"] == 300
    # the AI was given the true facts, calculated by code
    assert '"amount": 300' in llm.sent[0][1]


def test_message_with_wrong_amount_is_replaced_by_template(client, remind):
    add_order(client)
    r = remind(FakeLLM({"message": "Please pay ₹3000 today."}), customer_name="Sunita").json()
    assert r["source"] == "template"
    assert "₹300" in r["message"] and "3000" not in r["message"]


def test_message_with_link_is_rejected(client, remind):
    add_order(client)
    r = remind(FakeLLM({"message": "Pay ₹300 at http://evil.example"}), customer_name="Sunita").json()
    assert r["source"] == "template"


def test_works_when_ai_is_down(client, remind):
    add_order(client)
    r = remind(DownLLM(), customer_name="Sunita", language="english").json()
    assert r["source"] == "template" and "₹300" in r["message"] and "Hello Sunita" in r["message"]


def test_garbage_ai_reply_falls_back(client, remind):
    add_order(client)
    assert remind(FakeLLM("not json"), customer_name="Sunita").json()["source"] == "template"


def test_amount_is_balance_across_orders_and_payments(client, remind):
    add_order(client, total=300, paid=100)
    add_order(client, total=200)
    r = remind(DownLLM(), customer_name="sunita", language="hinglish", tone="firm").json()
    assert r["amount"] == 400 and "Namaste Sunita ji" in r["message"]


def test_reminder_for_one_order(client, remind):
    a = add_order(client, total=300)
    add_order(client, total=999)
    r = remind(DownLLM(), order_id=a["id"]).json()
    assert r["amount"] == 300


def test_nothing_pending_is_409(client, remind):
    add_order(client, paid=300)
    assert remind(DownLLM(), customer_name="Sunita").status_code == 409


def test_unknown_customer_and_order_are_404(client, remind):
    assert remind(DownLLM(), customer_name="Zed").status_code == 404
    assert remind(DownLLM(), order_id=999).status_code == 404


def test_must_give_exactly_one_target(client, remind):
    assert remind(DownLLM()).status_code == 422
    assert remind(DownLLM(), order_id=1, customer_name="Sunita").status_code == 422


def test_ambiguous_customer_is_409(client, remind):
    add_order(client, "Sunita Sharma")
    add_order(client, "Sunita Verma")
    assert remind(DownLLM(), customer_name="Sunita").status_code == 409
