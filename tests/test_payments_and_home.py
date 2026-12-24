def add_order(client, name, total, paid=0):
    return client.post("/orders", json={
        "customer_name": name, "items": [{"name": "blouse", "quantity": 1}],
        "total_amount": total, "amount_paid": paid,
    }).json()


def test_payment_goes_to_oldest_orders_first(client):
    a = add_order(client, "Sunita", 300)
    b = add_order(client, "Sunita", 200)
    r = client.post("/payments", json={"customer_name": "sunita", "amount": 400})
    assert r.status_code == 200
    body = r.json()
    assert body["applied"] == [
        {"order_id": a["id"], "amount": 300},
        {"order_id": b["id"], "amount": 100},
    ]
    assert body["remaining_balance"] == 100
    assert client.get(f"/orders/{a['id']}").json()["balance"] == 0
    assert client.get(f"/orders/{b['id']}").json()["balance"] == 100
    dash = client.get("/dashboard").json()
    assert dash["money_due"][0]["total_balance"] == 100


def test_overpayment_is_rejected_and_changes_nothing(client):
    add_order(client, "Sunita", 300)
    assert client.post("/payments", json={"customer_name": "Sunita", "amount": 301}).status_code == 422
    assert client.get("/dashboard").json()["money_due"][0]["total_balance"] == 300


def test_payment_errors(client):
    assert client.post("/payments", json={"customer_name": "Zed", "amount": 5}).status_code == 404
    add_order(client, "Sunita", 300, paid=300)
    assert client.post("/payments", json={"customer_name": "Sunita", "amount": 5}).status_code == 409
    assert client.post("/payments", json={"customer_name": "Sunita", "amount": 0}).status_code == 422


def test_home_page_and_assets_are_served(client):
    home = client.get("/")
    assert home.status_code == 200 and "text/html" in home.headers["content-type"]
    assert "Parcha" in home.text
    assert client.get("/static/app.js").status_code == 200
    assert client.get("/static/style.css").status_code == 200
