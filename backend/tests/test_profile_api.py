"""Правка профиля: меняется только имя, роль из профиля ушла."""

import pytest
from fastapi.testclient import TestClient

from tests.helpers import bearer, create_event, register

pytestmark = pytest.mark.api


def test_update_name(client: TestClient) -> None:
    user = register(client, name="Иван")

    response = client.patch("/api/users/me", json={"name": "Иван Посетитель"}, headers=bearer(user))

    assert response.status_code == 200
    assert response.json()["name"] == "Иван Посетитель"
    assert client.get("/api/users/me", headers=bearer(user)).json()["name"] == "Иван Посетитель"


def test_role_field_is_gone_from_profile(client: TestClient) -> None:
    user = register(client)

    assert "role" not in user["user"]
    assert "role" not in client.get("/api/users/me", headers=bearer(user)).json()


def test_any_user_creates_event_without_becoming_someone_else(client: TestClient) -> None:
    user = register(client)

    event = create_event(client, bearer(user))

    assert event["status"] == "draft"
    assert event["organizer_id"] == user["user"]["id"]


def test_update_name_is_trimmed(client: TestClient) -> None:
    user = register(client)

    response = client.patch("/api/users/me", json={"name": "  Мария  "}, headers=bearer(user))

    assert response.status_code == 200
    assert response.json()["name"] == "Мария"


def test_update_requires_token(client: TestClient) -> None:
    assert client.patch("/api/users/me", json={"name": "Кто-то"}).status_code == 401


def test_empty_patch_keeps_profile(client: TestClient) -> None:
    user = register(client)

    response = client.patch("/api/users/me", json={}, headers=bearer(user))

    assert response.status_code == 200
    assert response.json()["name"] == user["user"]["name"]
