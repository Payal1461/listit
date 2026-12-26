def test_profile_save_and_update(client):
    assert client.get("/profile").json() is None
    body = {"name": " Sunita ", "phone": "9876543210", "business_type": "tailor", "state": "Delhi"}
    assert client.put("/profile", json=body).status_code == 200
    assert client.get("/profile").json()["name"] == "Sunita"
    client.put("/profile", json={**body, "state": "Bihar"})
    assert client.get("/profile").json()["state"] == "Bihar"


def test_profile_rejects_bad_phone(client):
    body = {"name": "Sunita", "phone": "123", "state": "Delhi"}
    assert client.put("/profile", json=body).status_code == 422
