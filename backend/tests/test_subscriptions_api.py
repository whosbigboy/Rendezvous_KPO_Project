import pytest
from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, register

pytestmark = pytest.mark.api


def test_subscribe_and_list(client: TestClient) -> None:
    organizer = register(client, name="Организатор")
    visitor = register(client, email=VISITOR_EMAIL, name="Гость")

    subscribed = client.put(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor)
    )
    listing = client.get("/api/users/me/subscriptions", headers=bearer(visitor))
    followers = client.get("/api/users/me/followers", headers=bearer(organizer))

    assert subscribed.status_code == 204
    assert [item["organizer"]["name"] for item in listing.json()["items"]] == ["Организатор"]
    assert [item["name"] for item in followers.json()["items"]] == ["Гость"]


def test_subscription_is_idempotent(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL)

    first = client.put(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor)
    )
    second = client.put(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor)
    )
    listing = client.get("/api/users/me/subscriptions", headers=bearer(visitor))

    assert first.status_code == 204
    assert second.status_code == 204
    assert len(listing.json()["items"]) == 1


def test_unsubscribe_removes_subscription(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL)
    client.put(f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor))

    removed = client.delete(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor)
    )
    again = client.delete(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor)
    )
    listing = client.get("/api/users/me/subscriptions", headers=bearer(visitor))

    assert removed.status_code == 204
    assert again.status_code == 204
    assert listing.json()["items"] == []


def test_cannot_subscribe_to_self(client: TestClient) -> None:
    organizer = register(client)

    response = client.put(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(organizer)
    )

    assert response.status_code == 409
    assert "yourself" in response.json()["detail"]


def test_can_subscribe_to_any_user(client: TestClient) -> None:
    first = register(client, email=VISITOR_EMAIL)
    second = register(client, name="Автор")

    response = client.put(f"/api/users/{first['user']['id']}/subscription", headers=bearer(second))

    assert response.status_code == 204
    subscribed = client.get("/api/users/me/subscriptions", headers=bearer(second)).json()["items"]
    assert [item["organizer"]["id"] for item in subscribed] == [first["user"]["id"]]


def test_subscribe_to_unknown_user_returns_404(client: TestClient) -> None:
    visitor = register(client, email=VISITOR_EMAIL)

    response = client.put(
        "/api/users/00000000-0000-0000-0000-000000000000/subscription", headers=bearer(visitor)
    )

    assert response.status_code == 404


def test_subscription_requires_authentication(client: TestClient) -> None:
    organizer = register(client)

    response = client.put(f"/api/users/{organizer['user']['id']}/subscription")

    assert response.status_code == 401
