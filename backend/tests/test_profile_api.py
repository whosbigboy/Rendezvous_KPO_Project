"""Правка профиля: имя и смена роли с защитой от потери мероприятий."""

from fastapi.testclient import TestClient

from tests.helpers import bearer, create_event, register


def test_update_name(client: TestClient) -> None:
    user = register(client, role="user", name="Иван")

    response = client.patch("/api/users/me", json={"name": "Иван Посетитель"}, headers=bearer(user))

    assert response.status_code == 200
    assert response.json()["name"] == "Иван Посетитель"
    assert client.get("/api/users/me", headers=bearer(user)).json()["name"] == "Иван Посетитель"


def test_visitor_becomes_organizer(client: TestClient) -> None:
    user = register(client, role="user")

    response = client.patch("/api/users/me", json={"role": "organizer"}, headers=bearer(user))

    assert response.status_code == 200
    assert response.json()["role"] == "organizer"
    event = create_event(client, bearer(user))
    assert event["status"] == "draft"


def test_organizer_without_events_can_become_visitor(client: TestClient) -> None:
    user = register(client)

    response = client.patch("/api/users/me", json={"role": "user"}, headers=bearer(user))

    assert response.status_code == 200
    assert response.json()["role"] == "user"


def test_organizer_with_events_cannot_downgrade(client: TestClient) -> None:
    organizer = register(client)
    create_event(client, bearer(organizer))

    response = client.patch("/api/users/me", json={"role": "user"}, headers=bearer(organizer))

    assert response.status_code == 409
    assert "cannot become a visitor" in response.json()["detail"]


def test_update_requires_token(client: TestClient) -> None:
    assert client.patch("/api/users/me", json={"name": "Кто-то"}).status_code == 401


def test_empty_patch_keeps_profile(client: TestClient) -> None:
    user = register(client)

    response = client.patch("/api/users/me", json={}, headers=bearer(user))

    assert response.status_code == 200
    assert response.json()["name"] == user["user"]["name"]
