from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_check() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_create_publish_and_register_event() -> None:
    event = client.post(
        "/api/events",
        json={
            "organizer_id": "organizer-1",
            "title": "Architecture meetup",
            "starts_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
            "capacity": 2,
        },
    )
    assert event.status_code == 201
    event_id = event.json()["id"]

    published = client.post(
        f"/api/events/{event_id}/publish",
        headers={"organizer-id": "organizer-1"},
    )
    assert published.status_code == 200

    registered = client.post(
        f"/api/events/{event_id}/registrations",
        json={"user_id": "user-1"},
    )
    assert registered.status_code == 200
    assert registered.json()["participant_ids"] == ["user-1"]
