from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, create_event, future, publish, register

pytestmark = pytest.mark.api


def test_create_event_requires_authentication(client: TestClient) -> None:
    response = client.post(
        "/api/events", json={"title": "Без токена", "starts_at": future(), "capacity": 5}
    )

    assert response.status_code == 401


def test_any_authenticated_user_can_create_event(client: TestClient) -> None:
    visitor = register(client, email=VISITOR_EMAIL, name="Гость")

    response = client.post(
        "/api/events",
        json={"title": "Встреча", "starts_at": future(), "capacity": 5},
        headers=bearer(visitor),
    )

    assert response.status_code == 201
    assert response.json()["status"] == "draft"
    assert response.json()["organizer_id"] == visitor["user"]["id"]


def test_create_event_fills_domain_defaults(client: TestClient) -> None:
    organizer = register(client)

    event = create_event(client, bearer(organizer), title="  Концерт  ")

    assert event["title"] == "Концерт"
    assert event["status"] == "draft"
    assert event["booked_count"] == 0
    assert event["available_seats"] == event["capacity"]


def test_create_event_rejects_invalid_payload(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    invalid = [
        {"title": ""},
        {"capacity": 0},
        {"price": -1},
        {"duration_minutes": 5},
    ]

    for payload in invalid:
        body = {"title": "Встреча", "starts_at": future(), "capacity": 5, **payload}
        response = client.post("/api/events", json=body, headers=headers)
        assert response.status_code == 422, payload


def test_create_event_rejects_past_date(client: TestClient) -> None:
    organizer = register(client)
    past = (datetime.now(UTC) - timedelta(hours=1)).isoformat()

    response = client.post(
        "/api/events",
        json={"title": "Прошлое", "starts_at": past, "capacity": 5},
        headers=bearer(organizer),
    )

    assert response.status_code == 409
    assert "future" in response.json()["detail"]


def test_publish_and_cancel_by_owner(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    event = create_event(client, headers)

    published = publish(client, event["id"], headers)
    cancelled = client.post(f"/api/events/{event['id']}/cancel", headers=headers)

    assert published["status"] == "published"
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"


def test_publish_forbidden_for_other_organizer(client: TestClient) -> None:
    owner = register(client)
    stranger = register(client, email="stranger@example.com")
    event = create_event(client, bearer(owner))

    response = client.post(f"/api/events/{event['id']}/publish", headers=bearer(stranger))

    assert response.status_code == 403


def test_publish_unknown_event_returns_404(client: TestClient) -> None:
    organizer = register(client)

    response = client.post(
        "/api/events/00000000-0000-0000-0000-000000000000/publish", headers=bearer(organizer)
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_cancelled_event_cannot_be_published_or_cancelled_twice(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    event = create_event(client, headers)
    client.post(f"/api/events/{event['id']}/cancel", headers=headers)

    republish = client.post(f"/api/events/{event['id']}/publish", headers=headers)
    again = client.post(f"/api/events/{event['id']}/cancel", headers=headers)

    assert republish.status_code == 409
    assert again.status_code == 409


def test_get_event_returns_detail_and_404(client: TestClient) -> None:
    organizer = register(client)
    event = create_event(client, bearer(organizer), event_type="concert")

    found = client.get(f"/api/events/{event['id']}")
    missing = client.get("/api/events/00000000-0000-0000-0000-000000000000")

    assert found.status_code == 200
    assert found.json()["event_type"] == "concert"
    assert missing.status_code == 404


def test_list_events_returns_only_published_sorted_by_date(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    later = create_event(client, headers, title="Позже", starts_at=future(10))
    sooner = create_event(client, headers, title="Раньше", starts_at=future(2))
    publish(client, later["id"], headers)
    publish(client, sooner["id"], headers)
    create_event(client, headers, title="Черновик")

    response = client.get("/api/events")

    assert response.status_code == 200
    assert [item["title"] for item in response.json()["items"]] == ["Раньше", "Позже"]


def test_list_events_filters_by_type_date_and_query(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    concert = create_event(
        client, headers, title="Симфонический концерт", event_type="concert", starts_at=future(3)
    )
    meetup = create_event(
        client, headers, title="Python meetup", event_type="meetup", starts_at=future(20)
    )
    publish(client, concert["id"], headers)
    publish(client, meetup["id"], headers)

    by_type = client.get("/api/events", params={"event_type": "concert"}).json()["items"]
    by_query = client.get("/api/events", params={"q": "python"}).json()["items"]
    until = (datetime.now(UTC) + timedelta(days=7)).isoformat()
    by_date = client.get("/api/events", params={"starts_before": until}).json()["items"]

    assert [item["id"] for item in by_type] == [concert["id"]]
    assert [item["id"] for item in by_query] == [meetup["id"]]
    assert [item["id"] for item in by_date] == [concert["id"]]


def test_update_event_applies_partial_changes(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    event = create_event(client, headers)

    response = client.patch(
        f"/api/events/{event['id']}",
        headers=headers,
        json={"title": "Новое название", "price": 900},
    )

    assert response.status_code == 200
    updated = response.json()
    assert updated["title"] == "Новое название"
    assert updated["price"] == 900
    assert updated["capacity"] == event["capacity"]


def test_update_event_rejects_invalid_changes(client: TestClient) -> None:
    owner = register(client)
    stranger = register(client, email="stranger@example.com")
    headers = bearer(owner)
    event = create_event(client, headers)

    past = client.patch(
        f"/api/events/{event['id']}",
        headers=headers,
        json={"starts_at": (datetime.now(UTC) - timedelta(days=1)).isoformat()},
    )
    foreign = client.patch(
        f"/api/events/{event['id']}", headers=bearer(stranger), json={"title": "Взлом"}
    )

    assert past.status_code == 409
    assert foreign.status_code == 403


def test_update_cancelled_event_is_forbidden(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    event = create_event(client, headers)
    client.post(f"/api/events/{event['id']}/cancel", headers=headers)

    response = client.patch(f"/api/events/{event['id']}", headers=headers, json={"title": "Поздно"})

    assert response.status_code == 409


def test_organizer_events_are_public(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visible = create_event(client, headers, title="Видимое")
    hidden = create_event(client, headers, title="Черновик")
    publish(client, visible["id"], headers)

    response = client.get(f"/api/users/{organizer['user']['id']}/events")

    assert response.status_code == 200
    assert [event["title"] for event in response.json()["items"]] == ["Видимое"]
    assert hidden["title"] not in [event["title"] for event in response.json()["items"]]
