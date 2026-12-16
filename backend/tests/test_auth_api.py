from fastapi.testclient import TestClient

from tests.helpers import ORGANIZER_EMAIL, PASSWORD, bearer, create_event, publish, register


def test_health_check(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_register_returns_token_and_profile(client: TestClient) -> None:
    body = register(client, name="  Иван  ")

    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["email"] == ORGANIZER_EMAIL
    assert body["user"]["name"] == "Иван"
    assert body["user"]["role"] == "organizer"
    assert "password" not in str(body["user"]).lower()


def test_register_normalizes_email_case(client: TestClient) -> None:
    first = register(client, email="Organizer@Example.COM")
    second = register(client, email="another@example.com")

    assert first["user"]["email"] == "organizer@example.com"
    assert second["user"]["email"] == "another@example.com"


def test_register_rejects_duplicate_email(client: TestClient) -> None:
    register(client)

    response = client.post(
        "/api/auth/register",
        json={"email": ORGANIZER_EMAIL, "name": "Другой", "password": PASSWORD, "role": "user"},
    )

    assert response.status_code == 409
    assert "already registered" in response.json()["detail"]


def test_register_validates_payload(client: TestClient) -> None:
    invalid = [
        {"email": "no-at-sign", "name": "Иван", "password": PASSWORD},
        {"email": "a@b.ru", "name": "", "password": PASSWORD},
        {"email": "a@b.ru", "name": "Иван", "password": "short"},
        {"email": "a@b.ru", "name": "Иван", "password": PASSWORD, "role": "admin"},
    ]

    for payload in invalid:
        response = client.post("/api/auth/register", json=payload)
        assert response.status_code == 422, payload


def test_login_returns_token(client: TestClient) -> None:
    register(client)

    response = client.post(
        "/api/auth/login", json={"email": ORGANIZER_EMAIL.upper(), "password": PASSWORD}
    )

    assert response.status_code == 200
    assert response.json()["user"]["email"] == ORGANIZER_EMAIL


def test_login_rejects_wrong_password_and_unknown_email(client: TestClient) -> None:
    register(client)

    wrong = client.post(
        "/api/auth/login", json={"email": ORGANIZER_EMAIL, "password": "wrong-password"}
    )
    unknown = client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD}
    )

    assert wrong.status_code == 401
    assert unknown.status_code == 401
    assert wrong.json()["detail"] == "Invalid email or password"


def test_me_requires_token(client: TestClient) -> None:
    assert client.get("/api/users/me").status_code == 401

    invalid = client.get("/api/users/me", headers={"Authorization": "Bearer broken.token.value"})
    assert invalid.status_code == 401


def test_me_returns_current_user(client: TestClient) -> None:
    body = register(client, name="Мария")

    response = client.get("/api/users/me", headers=bearer(body))

    assert response.status_code == 200
    assert response.json()["name"] == "Мария"
    assert response.json()["id"] == body["user"]["id"]


def test_public_profile_hides_email(client: TestClient) -> None:
    body = register(client)

    response = client.get(f"/api/users/{body['user']['id']}")

    assert response.status_code == 200
    payload = response.json()
    assert payload["id"] == body["user"]["id"]
    assert payload["name"] == "Организатор"
    assert payload["role"] == "organizer"
    assert "email" not in payload


def test_public_profile_returns_404(client: TestClient) -> None:
    response = client.get("/api/users/00000000-0000-0000-0000-000000000000")

    assert response.status_code == 404


def test_logout_revokes_the_token(client: TestClient) -> None:
    body = register(client)

    logout = client.post("/api/auth/logout", headers=bearer(body))
    after = client.get("/api/users/me", headers=bearer(body))

    assert logout.status_code == 204
    assert after.status_code == 401
    assert after.json()["detail"] == "Token has been revoked"


def test_logout_requires_a_valid_token(client: TestClient) -> None:
    assert client.post("/api/auth/logout").status_code == 401

    body = register(client)
    assert client.post("/api/auth/logout", headers=bearer(body)).status_code == 204
    # Повторный выход тем же токеном уже не принимается.
    assert client.post("/api/auth/logout", headers=bearer(body)).status_code == 401


def test_logout_does_not_affect_other_sessions(client: TestClient) -> None:
    first = register(client)
    second = client.post(
        "/api/auth/login", json={"email": ORGANIZER_EMAIL, "password": PASSWORD}
    ).json()

    client.post("/api/auth/logout", headers=bearer(first))

    assert client.get("/api/users/me", headers=bearer(second)).status_code == 200


def test_revoked_token_is_ignored_for_anonymous_views(client: TestClient) -> None:
    body = register(client)
    event = create_event(client, bearer(body), capacity=5)
    publish(client, event["id"], bearer(body))
    client.post("/api/auth/logout", headers=bearer(body))

    # Афиша остаётся доступной, но как анонимному пользователю.
    response = client.get(f"/api/events/{event['id']}", headers=bearer(body))

    assert response.status_code == 200
    assert response.json()["liked_by_me"] is False
