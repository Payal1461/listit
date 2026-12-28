from app.services.direction import i_owe


def test_owe_direction():
    assert i_owe("Mujhe Kunal ko 500 rupay dene hain")
    assert i_owe("मुझे कुणाल को 500 देने हैं")
    assert i_owe("I have to pay Kunal 500")
    assert not i_owe("Kunal ne mujhe 500 dene hain")
    assert not i_owe("Mujhe Sunita ko 2 blouse dene hain, 300 baaki")
    assert not i_owe("Sunita ko do blouse Friday tak, 300 baaki")


def test_history_records_events(client):
    order = {"customer_name": "Kunal", "items": [{"name": "shirt", "quantity": 2}], "total_amount": 500}
    made = client.post("/orders", json=order).json()
    client.post(f"/orders/{made['id']}/payment", json={"amount": 100})
    client.post(f"/orders/{made['id']}/deliver")
    row = client.get("/history").json()[0]
    assert row["balance"] == 400
    assert [e["what"] for e in row["events"]] == ["Order saved", "Received ₹100", "Delivered"]


def test_debts_stay_separate_from_money_to_get(client):
    made = client.post("/debts", json={"person": "Kunal", "amount": 500}).json()
    assert client.get("/dashboard").json()["money_due"] == []
    assert client.get("/debts").json()[0]["amount"] == 500
    client.post(f"/debts/{made['id']}/paid")
    assert client.get("/debts").json() == []
