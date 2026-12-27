from app import auth


def test_sellers_see_only_their_own_data(client, monkeypatch):
    for name in ("FIREBASE_API_KEY", "FIREBASE_AUTH_DOMAIN", "FIREBASE_PROJECT_ID"):
        monkeypatch.setenv(name, "x")
    monkeypatch.setattr(auth, "verify_token", lambda token, project: token)
    asha, bina = ({"Authorization": f"Bearer {n}"} for n in ("asha", "bina"))

    assert client.get("/dashboard").status_code == 401
    order = {"customer_name": "Sunita", "items": [{"name": "blouse", "quantity": 2}], "total_amount": 300}
    made = client.post("/orders", json=order, headers=asha).json()

    assert client.get("/dashboard", headers=bina).json()["money_due"] == []
    assert client.get(f"/orders/{made['id']}", headers=bina).status_code == 404
    assert client.post(f"/orders/{made['id']}/deliver", headers=bina).status_code == 404
    assert client.get("/dashboard", headers=asha).json()["money_due"][0]["total_balance"] == 300


def test_unverified_email_is_rejected(monkeypatch):
    import pytest
    from google.oauth2 import id_token

    claims = {"iss": "https://securetoken.google.com/p", "sub": "u1",
              "email_verified": False, "firebase": {"sign_in_provider": "password"}}
    monkeypatch.setattr(id_token, "verify_firebase_token", lambda *a, **k: claims)
    with pytest.raises(ValueError):
        auth.verify_token("t", "p")
    claims["email_verified"] = True
    assert auth.verify_token("t", "p") == "u1"
