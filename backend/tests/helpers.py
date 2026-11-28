from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient

ORGANIZER_EMAIL = "organizer@example.com"
VISITOR_EMAIL = "visitor@example.com"
PASSWORD = "secret123"


def future(days: int = 1) -> str:
    return (datetime.now(UTC) + timedelta(days=days)).isoformat()


def register(
    client: TestClient,
    email: str = ORGANIZER_EMAIL,
    role: str = "organizer",
    name: str = "Организатор",
    password: str = PASSWORD,
) -> dict[str, Any]:
    response = client.post(
        "/api/auth/register",
        json={"email": email, "name": name, "password": password, "role": role},
    )
    assert response.status_code == 201, response.text
    return response.json()


def bearer(payload: dict[str, Any]) -> dict[str, str]:
    return {"Authorization": f"Bearer {payload['access_token']}"}


def create_event(client: TestClient, token: dict[str, str], **overrides: Any) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "title": "Architecture meetup",
        "description": "Разбор слоистой архитектуры",
        "event_type": "meetup",
        "starts_at": future(),
        "duration_minutes": 120,
        "capacity": 2,
        "price": 500,
    }
    payload.update(overrides)
    response = client.post("/api/events", json=payload, headers=token)
    assert response.status_code == 201, response.text
    return response.json()


def publish(client: TestClient, event_id: str, token: dict[str, str]) -> dict[str, Any]:
    response = client.post(f"/api/events/{event_id}/publish", headers=token)
    assert response.status_code == 200, response.text
    return response.json()
