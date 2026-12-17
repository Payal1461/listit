def make_order(client, **overrides):
    body = {
        "customer_name": "Sunita",
        "items": [{"name": "blouse", "quantity": 2}],
        "total_amount": 300,
        "due_date": "2027-01-05",
    }
    body.update(overrides)
    return client.post("/orders", json=body)


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_create_order_with_stated_total(client):
    r = make_order(client)
    assert r.status_code == 201
    data = r.json()
    assert data["total_amount"] == 300
    assert data["balance"] == 300
    assert data["status"] == "pending"


def test_total_calculated_from_item_prices(client):
    r = make_order(
        client,
        total_amount=None,
        items=[
            {"name": "samosa", "quantity": 10, "unit_price": 12},
            {"name": "chai", "quantity": 2, "unit_price": 10},
        ],
    )
    assert r.json()["total_amount"] == 140


def test_order_without_any_price_is_rejected(client):
    r = make_order(client, total_amount=None)
    assert r.status_code == 422


def test_same_customer_name_is_reused(client):
    make_order(client, customer_name="Sunita")
    make_order(client, customer_name="  sunita ")
    dash = client.get("/dashboard").json()
    assert len(dash["money_due"]) == 1
    assert dash["money_due"][0]["total_balance"] == 600


def test_advance_payment_reduces_balance(client):
    r = make_order(client, amount_paid=100)
    assert r.json()["balance"] == 200


def test_payment_and_overpayment(client):
    order_id = make_order(client).json()["id"]
    r = client.post(f"/orders/{order_id}/payment", json={"amount": 120})
    assert r.json()["balance"] == 180
    too_much = client.post(f"/orders/{order_id}/payment", json={"amount": 500})
    assert too_much.status_code == 422


def test_dashboard_sections(client):
    a = make_order(client, customer_name="Sunita", due_date="2027-01-10").json()["id"]
    make_order(client, customer_name="Ravi", due_date="2027-01-02", total_amount=500)
    dash = client.get("/dashboard").json()
    # earliest due date first
    assert [o["customer_name"] for o in dash["to_deliver"]] == ["Ravi", "Sunita"]
    # biggest balance first
    assert dash["money_due"][0]["customer_name"] == "Ravi"

    client.post(f"/orders/{a}/deliver")
    client.post(f"/orders/{a}/payment", json={"amount": 300})
    dash = client.get("/dashboard").json()
    assert len(dash["to_deliver"]) == 1
    assert [d["customer_name"] for d in dash["money_due"]] == ["Ravi"]


def test_missing_order_returns_404(client):
    assert client.get("/orders/999").status_code == 404
