from datetime import UTC, datetime, timedelta
from types import SimpleNamespace

from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, create_event, publish, register


def test_booking_requires_authentication(client: TestClient) -> None:
    organizer = register(client)
    event = create_event(client, bearer(organizer))

    response = client.post(f"/api/events/{event['id']}/bookings")

    assert response.status_code == 401


def test_booking_decrements_available_seats(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visitor = register(client, email=VISITOR_EMAIL, role="user", name="Гость")
    event = create_event(client, headers, capacity=2)
    publish(client, event["id"], headers)

    booking = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))
    event_after = client.get(f"/api/events/{event['id']}").json()

    assert booking.status_code == 201
    assert booking.json()["status"] == "active"
    assert event_after["booked_count"] == 1
    assert event_after["available_seats"] == 1


def test_booking_twice_is_conflict(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, headers, capacity=5)
    publish(client, event["id"], headers)
    client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    second = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    assert second.status_code == 409
    assert "already booked" in second.json()["detail"]


def test_booking_requires_published_event(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, bearer(organizer))

    response = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    assert response.status_code == 409
    assert "published" in response.json()["detail"]


def test_booking_respects_capacity(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    event = create_event(client, headers, capacity=1)
    publish(client, event["id"], headers)
    first = register(client, email=VISITOR_EMAIL, role="user")
    second = register(client, email="second@example.com", role="user")

    client.post(f"/api/events/{event['id']}/bookings", headers=bearer(first))
    response = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(second))

    assert response.status_code == 409
    assert "No seats left" in response.json()["detail"]


def test_booking_unknown_event_returns_404(client: TestClient) -> None:
    visitor = register(client, email=VISITOR_EMAIL, role="user")

    response = client.post(
        "/api/events/00000000-0000-0000-0000-000000000000/bookings", headers=bearer(visitor)
    )

    assert response.status_code == 404


def test_booking_started_event_is_rejected(
    client: TestClient, repositories: SimpleNamespace
) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, headers)
    publish(client, event["id"], headers)

    stored = repositories.events.get(__import__("uuid").UUID(event["id"]))
    stored.starts_at = datetime.now(UTC) - timedelta(minutes=5)
    repositories.events.save(stored)

    response = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    assert response.status_code == 409
    assert "already started" in response.json()["detail"]


def test_cancel_booking_frees_seat(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, headers, capacity=1)
    publish(client, event["id"], headers)
    client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    cancelled = client.delete(f"/api/events/{event['id']}/bookings/me", headers=bearer(visitor))
    event_after = client.get(f"/api/events/{event['id']}").json()

    assert cancelled.status_code == 204
    assert event_after["booked_count"] == 0

    again = client.delete(f"/api/events/{event['id']}/bookings/me", headers=bearer(visitor))
    assert again.status_code == 404


def test_my_bookings_include_event_card(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, headers, title="Бронируемое")
    publish(client, event["id"], headers)
    client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    response = client.get("/api/users/me/bookings", headers=bearer(visitor))

    assert response.status_code == 200
    items = response.json()
    assert len(items) == 1
    assert items[0]["event"]["title"] == "Бронируемое"
    assert items[0]["booking"]["status"] == "active"


def test_participants_are_visible_only_to_organizer(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visitor = register(client, email=VISITOR_EMAIL, role="user", name="Гость")
    event = create_event(client, headers, capacity=3)
    publish(client, event["id"], headers)
    client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    owner_view = client.get(f"/api/events/{event['id']}/participants", headers=headers)
    visitor_view = client.get(f"/api/events/{event['id']}/participants", headers=bearer(visitor))

    assert owner_view.status_code == 200
    assert owner_view.json() == [{"id": visitor["user"]["id"], "name": "Гость", "role": "user"}]
    assert visitor_view.status_code == 403


def test_reducing_capacity_below_bookings_is_rejected(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    first = register(client, email=VISITOR_EMAIL, role="user")
    second = register(client, email="second@example.com", role="user")
    event = create_event(client, headers, capacity=5)
    publish(client, event["id"], headers)
    client.post(f"/api/events/{event['id']}/bookings", headers=bearer(first))
    client.post(f"/api/events/{event['id']}/bookings", headers=bearer(second))

    response = client.patch(f"/api/events/{event['id']}", headers=headers, json={"capacity": 1})

    assert response.status_code == 409
    assert "Capacity" in response.json()["detail"]


def test_cancelled_event_blocks_booking(client: TestClient) -> None:
    organizer = register(client)
    headers = bearer(organizer)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, headers)
    publish(client, event["id"], headers)
    client.post(f"/api/events/{event['id']}/cancel", headers=headers)

    response = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))

    assert response.status_code == 409
    assert "published" in response.json()["detail"]
