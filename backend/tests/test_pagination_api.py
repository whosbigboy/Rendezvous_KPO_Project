"""Постраничная выдача списков и фильтр «Подписки» в афише.

Все списочные эндпоинты отвечают конвертом {items, total, limit, offset}.
"""

import pytest
from fastapi.testclient import TestClient

from tests.helpers import bearer, create_event, future, publish, register

pytestmark = pytest.mark.api


def _published(client: TestClient, author: dict, title: str, **overrides) -> dict:
    event = create_event(client, bearer(author), title=title, **overrides)
    publish(client, event["id"], bearer(author))
    return event


def test_events_are_paginated(client: TestClient) -> None:
    author = register(client)
    ids = []
    for index in range(5):
        event = _published(client, author, f"Встреча {index}", starts_at=future(index + 1))
        ids.append(event["id"])

    first = client.get("/api/events", params={"limit": 2, "offset": 0}).json()
    second = client.get("/api/events", params={"limit": 2, "offset": 2}).json()
    tail = client.get("/api/events", params={"limit": 2, "offset": 4}).json()
    beyond = client.get("/api/events", params={"offset": 10}).json()

    assert first["total"] == 5
    assert first["limit"] == 2
    assert first["offset"] == 0
    assert [item["id"] for item in first["items"]] == ids[:2]
    assert [item["id"] for item in second["items"]] == ids[2:4]
    assert [item["id"] for item in tail["items"]] == ids[4:]
    assert beyond["items"] == []
    assert beyond["total"] == 5


def test_limit_and_offset_are_validated(client: TestClient) -> None:
    assert client.get("/api/events", params={"limit": 0}).status_code == 422
    assert client.get("/api/events", params={"limit": 101}).status_code == 422
    assert client.get("/api/events", params={"offset": -1}).status_code == 422


def test_events_subscribed_filter_keeps_followed_authors_only(client: TestClient) -> None:
    anna = register(client, email="anna@example.com", name="Анна")
    boris = register(client, email="boris@example.com", name="Борис")
    fan = register(client, email="fan@example.com", name="Фанат")
    _published(client, anna, "Аннина лекция", event_type="lecture")
    _published(client, boris, "Борисов концерт", event_type="music")
    client.put(f"/api/users/{anna['user']['id']}/subscription", headers=bearer(fan))

    subscribed = client.get("/api/events", params={"subscribed": True}, headers=bearer(fan))
    with_type = client.get(
        "/api/events", params={"subscribed": True, "event_type": "music"}, headers=bearer(fan)
    )

    assert subscribed.status_code == 200
    assert [item["title"] for item in subscribed.json()["items"]] == ["Аннина лекция"]
    assert subscribed.json()["total"] == 1
    assert with_type.json()["total"] == 0


def test_events_subscribed_filter_requires_authentication(client: TestClient) -> None:
    response = client.get("/api/events", params={"subscribed": True})

    assert response.status_code == 401


def test_organizers_are_paginated(client: TestClient) -> None:
    for index in range(3):
        author = register(client, email=f"a{index}@example.com", name=f"Автор {index}")
        _published(client, author, f"Встреча {index}")

    page = client.get("/api/users/organizers", params={"limit": 2, "offset": 2}).json()

    assert page["total"] == 3
    assert len(page["items"]) == 1


def test_notifications_are_paginated(client: TestClient) -> None:
    author = register(client)
    fan = register(client, email="fan@example.com", name="Фанат")
    client.put(f"/api/users/{author['user']['id']}/subscription", headers=bearer(fan))
    for index in range(3):
        _published(client, author, f"Встреча {index}")

    page = client.get(
        "/api/users/me/notifications", params={"limit": 2, "offset": 0}, headers=bearer(fan)
    ).json()

    assert page["total"] == 3
    assert len(page["items"]) == 2
