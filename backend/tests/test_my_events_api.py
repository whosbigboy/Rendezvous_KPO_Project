"""Личный кабинет: все свои встречи (черновики первыми) и счётчики статусов."""

import pytest
from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, create_event, future, publish, register

pytestmark = pytest.mark.api


def test_my_events_lists_drafts_first_and_includes_cancelled(client: TestClient) -> None:
    author = register(client)
    headers = bearer(author)
    published_event = create_event(client, headers, title="В афише")
    publish(client, published_event["id"], headers)
    cancelled = create_event(client, headers, title="Отменённая")
    publish(client, cancelled["id"], headers)
    client.post(f"/api/events/{cancelled['id']}/cancel", headers=headers)
    draft_late = create_event(client, headers, title="Черновик поздний", starts_at=future(30))
    create_event(client, headers, title="Черновик ранний")

    items = client.get("/api/users/me/events", headers=headers).json()["items"]

    assert [item["title"] for item in items[:2]] == ["Черновик ранний", "Черновик поздний"]
    statuses = {item["title"]: item["status"] for item in items}
    assert statuses["В афише"] == "published"
    assert statuses["Отменённая"] == "cancelled"
    assert draft_late["status"] == "draft"


def test_my_events_filters_by_type(client: TestClient) -> None:
    author = register(client)
    headers = bearer(author)
    create_event(client, headers, title="Лекция", event_type="lecture")
    create_event(client, headers, title="Концерт", event_type="music")

    items = client.get("/api/users/me/events?event_type=music", headers=headers).json()["items"]

    assert [item["title"] for item in items] == ["Концерт"]


def test_my_events_are_private(client: TestClient) -> None:
    stranger = register(client, email=VISITOR_EMAIL)
    assert client.get("/api/users/me/events").status_code == 401
    assert client.get("/api/users/me/events", headers=bearer(stranger)).json()["items"] == []


def test_public_profile_does_not_expose_drafts(client: TestClient) -> None:
    author = register(client)
    create_event(client, bearer(author), title="Черновик")
    visible = create_event(client, bearer(author), title="Афиша")
    publish(client, visible["id"], bearer(author))

    events = client.get(f"/api/users/{author['user']['id']}/events").json()["items"]

    assert [item["title"] for item in events] == ["Афиша"]


def test_my_events_summary_counts_by_status(client: TestClient) -> None:
    author = register(client)
    headers = bearer(author)
    create_event(client, headers, title="Черновик")
    first = create_event(client, headers, title="Афиша")
    publish(client, first["id"], headers)
    second = create_event(client, headers, title="Отмена")
    publish(client, second["id"], headers)
    client.post(f"/api/events/{second['id']}/cancel", headers=headers)

    summary = client.get("/api/users/me/events/summary", headers=headers).json()

    assert summary == {"draft": 1, "published": 1, "cancelled": 1}
