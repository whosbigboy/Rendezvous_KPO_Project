"""Уведомления подписчикам и история посещений в личном кабинете."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, create_event, publish, register


def _follow(client: TestClient, follower: dict, organizer: dict) -> None:
    response = client.put(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(follower)
    )
    assert response.status_code == 204, response.text


def test_publish_notifies_followers(client: TestClient) -> None:
    organizer = register(client)
    follower = register(client, email=VISITOR_EMAIL, role="user")
    _follow(client, follower, organizer)
    event = create_event(client, bearer(organizer))

    publish(client, event["id"], bearer(organizer))

    notifications = client.get("/api/users/me/notifications", headers=bearer(follower)).json()
    assert len(notifications) == 1
    assert notifications[0]["kind"] == "event_published"
    assert event["title"] in notifications[0]["message"]
    assert notifications[0]["event_id"] == event["id"]
    assert notifications[0]["read_at"] is None


def test_non_follower_receives_nothing(client: TestClient) -> None:
    organizer = register(client)
    stranger = register(client, email="stranger@example.com", role="user")
    event = create_event(client, bearer(organizer))

    publish(client, event["id"], bearer(organizer))

    assert client.get("/api/users/me/notifications", headers=bearer(stranger)).json() == []
    assert client.get(
        "/api/users/me/notifications/unread-count", headers=bearer(stranger)
    ).json() == {"unread": 0}


def test_publishing_twice_does_not_duplicate_notifications(client: TestClient) -> None:
    organizer = register(client)
    follower = register(client, email=VISITOR_EMAIL, role="user")
    _follow(client, follower, organizer)
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))

    again = client.post(f"/api/events/{event['id']}/publish", headers=bearer(organizer))

    assert again.status_code == 409
    notifications = client.get("/api/users/me/notifications", headers=bearer(follower)).json()
    assert len(notifications) == 1


def test_unread_count_and_mark_read(client: TestClient) -> None:
    organizer = register(client)
    follower = register(client, email=VISITOR_EMAIL, role="user")
    _follow(client, follower, organizer)
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))

    unread = client.get("/api/users/me/notifications/unread-count", headers=bearer(follower))
    assert unread.json() == {"unread": 1}

    notification_id = client.get("/api/users/me/notifications", headers=bearer(follower)).json()[0][
        "id"
    ]
    marked = client.post(
        f"/api/users/me/notifications/{notification_id}/read", headers=bearer(follower)
    )
    assert marked.status_code == 200
    assert marked.json()["read_at"] is not None

    repeat = client.post(
        f"/api/users/me/notifications/{notification_id}/read", headers=bearer(follower)
    )
    assert repeat.status_code == 200
    assert client.get(
        "/api/users/me/notifications/unread-count", headers=bearer(follower)
    ).json() == {"unread": 0}


def test_cannot_read_foreign_notification(client: TestClient) -> None:
    organizer = register(client)
    follower = register(client, email=VISITOR_EMAIL, role="user")
    stranger = register(client, email="stranger@example.com", role="user")
    _follow(client, follower, organizer)
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))
    notification_id = client.get("/api/users/me/notifications", headers=bearer(follower)).json()[0][
        "id"
    ]

    response = client.post(
        f"/api/users/me/notifications/{notification_id}/read", headers=bearer(stranger)
    )

    assert response.status_code == 403

    missing = client.post(
        "/api/users/me/notifications/0f1e0f9c-0000-4000-8000-000000000000/read",
        headers=bearer(follower),
    )
    assert missing.status_code == 404


def test_visits_show_past_events_from_bookings(client: TestClient, repositories) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))
    booking = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))
    assert booking.status_code == 201

    stored = repositories.events.get(UUID(event["id"]))
    repositories.events.save(replace(stored, starts_at=datetime.now(UTC) - timedelta(hours=2)))

    future_event = create_event(client, bearer(organizer), title="Ещё впереди")
    publish(client, future_event["id"], bearer(organizer))
    client.post(f"/api/events/{future_event['id']}/bookings", headers=bearer(visitor))

    visits = client.get("/api/users/me/visits", headers=bearer(visitor)).json()
    assert [item["title"] for item in visits] == [event["title"]]
