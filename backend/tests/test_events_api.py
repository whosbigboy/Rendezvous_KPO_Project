from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient

ORGANIZER = "organizer-1"


def future(days: int = 1) -> str:
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def create_event(client: TestClient, **overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "organizer_id": ORGANIZER,
        "title": "Architecture meetup",
        "description": "Разбор слоистой архитектуры",
        "event_type": "meetup",
        "starts_at": future(),
        "duration_minutes": 120,
        "capacity": 2,
        "price": 500,
    }
    payload.update(overrides)
    response = client.post("/api/events", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def publish(client: TestClient, event_id: str, organizer: str = ORGANIZER) -> dict[str, Any]:
    response = client.post(f"/api/events/{event_id}/publish", headers={"Organizer-Id": organizer})
    assert response.status_code == 200, response.text
    return response.json()


def test_health_check(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_create_event_fills_domain_defaults(client: TestClient) -> None:
    event = create_event(client, title="  Концерт  ", description="  зал  ")

    assert event["title"] == "Концерт"
    assert event["description"] == "зал"
    assert event["status"] == "draft"
    assert event["participant_ids"] == []
    assert event["price"] == 500
    assert event["duration_minutes"] == 120


def test_create_event_rejects_invalid_payload(client: TestClient) -> None:
    invalid_payloads = [
        {"title": ""},
        {"capacity": 0},
        {"price": -1},
        {"duration_minutes": 5},
        {"organizer_id": ""},
    ]

    for payload in invalid_payloads:
        response = client.post("/api/events", json={**_base_payload(), **payload})
        assert response.status_code == 422, payload


def test_create_event_rejects_past_date(client: TestClient) -> None:
    response = client.post(
        "/api/events",
        json=_base_payload(starts_at=(datetime.now(UTC) - timedelta(hours=1)).isoformat()),
    )

    assert response.status_code == 409
    assert "future" in response.json()["detail"]


def test_publish_requires_organizer(client: TestClient) -> None:
    event = create_event(client)

    forbidden = client.post(
        f"/api/events/{event['id']}/publish", headers={"Organizer-Id": "intruder"}
    )
    assert forbidden.status_code == 409

    missing_header = client.post(f"/api/events/{event['id']}/publish")
    assert missing_header.status_code == 422

    published = publish(client, event["id"])
    assert published["status"] == "published"


def test_publish_unknown_event_returns_404(client: TestClient) -> None:
    response = client.post(
        "/api/events/00000000-0000-0000-0000-000000000000/publish",
        headers={"Organizer-Id": ORGANIZER},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_get_event_returns_details_and_404(client: TestClient) -> None:
    event = create_event(client, event_type="concert")

    found = client.get(f"/api/events/{event['id']}")
    assert found.status_code == 200
    assert found.json()["event_type"] == "concert"

    assert client.get("/api/events/00000000-0000-0000-0000-000000000000").status_code == 404


def test_list_events_returns_only_published_sorted_by_date(client: TestClient) -> None:
    later = create_event(client, title="Позже", starts_at=future(10))
    sooner = create_event(client, title="Раньше", starts_at=future(2))
    publish(client, later["id"])
    publish(client, sooner["id"])
    create_event(client, title="Черновик")

    response = client.get("/api/events")

    assert response.status_code == 200
    assert [item["title"] for item in response.json()] == ["Раньше", "Позже"]


def test_list_events_filters_by_type_date_and_query(client: TestClient) -> None:
    concert = create_event(
        client, title="Симфонический концерт", event_type="concert", starts_at=future(3)
    )
    meetup = create_event(client, title="Python meetup", event_type="meetup", starts_at=future(20))
    publish(client, concert["id"])
    publish(client, meetup["id"])

    by_type = client.get("/api/events", params={"event_type": "concert"}).json()
    assert [item["id"] for item in by_type] == [concert["id"]]

    by_query = client.get("/api/events", params={"q": "python"}).json()
    assert [item["id"] for item in by_query] == [meetup["id"]]

    until = (datetime.now(UTC) + timedelta(days=7)).isoformat()
    by_date = client.get("/api/events", params={"starts_before": until}).json()
    assert [item["id"] for item in by_date] == [concert["id"]]


def test_register_user_enforces_rules(client: TestClient) -> None:
    event = create_event(client, capacity=1)

    not_published = client.post(
        f"/api/events/{event['id']}/registrations", json={"user_id": "user-1"}
    )
    assert not_published.status_code == 409

    publish(client, event["id"])
    registered = client.post(f"/api/events/{event['id']}/registrations", json={"user_id": "user-1"})
    assert registered.status_code == 200
    assert registered.json()["participant_ids"] == ["user-1"]

    duplicate = client.post(f"/api/events/{event['id']}/registrations", json={"user_id": "user-1"})
    assert duplicate.status_code == 409

    overflow = client.post(f"/api/events/{event['id']}/registrations", json={"user_id": "user-2"})
    assert overflow.status_code == 409
    assert "capacity" in overflow.json()["detail"]

    empty_user = client.post(f"/api/events/{event['id']}/registrations", json={"user_id": ""})
    assert empty_user.status_code == 422


def test_cancel_event_changes_status_and_blocks_actions(client: TestClient) -> None:
    event = create_event(client)
    publish(client, event["id"])

    cancelled = client.post(
        f"/api/events/{event['id']}/cancel", headers={"Organizer-Id": ORGANIZER}
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    again = client.post(f"/api/events/{event['id']}/cancel", headers={"Organizer-Id": ORGANIZER})
    assert again.status_code == 409

    republish = client.post(
        f"/api/events/{event['id']}/publish", headers={"Organizer-Id": ORGANIZER}
    )
    assert republish.status_code == 409

    registration = client.post(
        f"/api/events/{event['id']}/registrations", json={"user_id": "user-1"}
    )
    assert registration.status_code == 409


def test_update_event_applies_partial_changes(client: TestClient) -> None:
    event = create_event(client)

    response = client.patch(
        f"/api/events/{event['id']}",
        headers={"Organizer-Id": ORGANIZER},
        json={"title": "Новое название", "price": 900},
    )

    assert response.status_code == 200
    updated = response.json()
    assert updated["title"] == "Новое название"
    assert updated["price"] == 900
    assert updated["capacity"] == event["capacity"]


def test_update_event_rejects_invalid_changes(client: TestClient) -> None:
    event = create_event(client)
    publish(client, event["id"])
    client.post(f"/api/events/{event['id']}/registrations", json={"user_id": "user-1"})

    too_small = client.patch(
        f"/api/events/{event['id']}",
        headers={"Organizer-Id": ORGANIZER},
        json={"capacity": 0},
    )
    assert too_small.status_code == 422

    past = client.patch(
        f"/api/events/{event['id']}",
        headers={"Organizer-Id": ORGANIZER},
        json={"starts_at": (datetime.now(UTC) - timedelta(days=1)).isoformat()},
    )
    assert past.status_code == 409

    foreign = client.patch(
        f"/api/events/{event['id']}",
        headers={"Organizer-Id": "intruder"},
        json={"title": "Взлом"},
    )
    assert foreign.status_code == 409


def test_update_cancelled_event_is_forbidden(client: TestClient) -> None:
    event = create_event(client)
    client.post(f"/api/events/{event['id']}/cancel", headers={"Organizer-Id": ORGANIZER})

    response = client.patch(
        f"/api/events/{event['id']}",
        headers={"Organizer-Id": ORGANIZER},
        json={"title": "Поздно"},
    )

    assert response.status_code == 409


def _base_payload(**overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "organizer_id": ORGANIZER,
        "title": "Architecture meetup",
        "starts_at": future(),
        "capacity": 2,
    }
    payload.update(overrides)
    return payload
