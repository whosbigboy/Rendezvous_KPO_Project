from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

import pytest

from app.models.event import EventStatus
from app.repositories.event_repository import InMemoryEventRepository
from app.schemas.event import CreateEventRequest, UpdateEventRequest
from app.services.event_service import EventNotFoundError, EventRuleError, EventService

ORGANIZER = "organizer-1"


def make_service() -> EventService:
    return EventService(InMemoryEventRepository())


def create_request(**overrides: Any) -> CreateEventRequest:
    payload: dict[str, Any] = {
        "organizer_id": ORGANIZER,
        "title": "  Meetup  ",
        "description": "  описание  ",
        "event_type": "meetup",
        "starts_at": datetime.now(UTC) + timedelta(days=1),
        "capacity": 3,
        "price": 0,
    }
    payload.update(overrides)
    return CreateEventRequest(**payload)


def test_create_strips_whitespace_and_keeps_draft_status() -> None:
    event = make_service().create(create_request())

    assert event.title == "Meetup"
    assert event.description == "описание"
    assert event.status is EventStatus.DRAFT
    assert event.price == 0


def test_create_treats_naive_datetime_as_utc() -> None:
    naive_future = (datetime.now(UTC) + timedelta(days=2)).replace(tzinfo=None)

    event = make_service().create(create_request(starts_at=naive_future))

    assert event.starts_at == naive_future


def test_create_rejects_past_date() -> None:
    with pytest.raises(EventRuleError, match="future"):
        make_service().create(create_request(starts_at=datetime.now(UTC) - timedelta(minutes=1)))


def test_update_ignores_unset_fields() -> None:
    service = make_service()
    event = service.create(create_request())

    updated = service.update(event.id, ORGANIZER, UpdateEventRequest(price=700))

    assert updated.price == 700
    assert updated.title == event.title


def test_update_rejects_unknown_event() -> None:
    with pytest.raises(EventNotFoundError):
        make_service().update(uuid4(), ORGANIZER, UpdateEventRequest(price=1))


def test_get_returns_event_or_raises() -> None:
    service = make_service()
    event = service.create(create_request())

    assert service.get(event.id) == event

    with pytest.raises(EventNotFoundError):
        service.get(uuid4())


def test_search_matches_title_and_description_case_insensitively() -> None:
    service = make_service()
    titled = service.create(create_request(title="Python Meetup"))
    described = service.create(create_request(title="Другое", description="Про PYTHON"))
    service.publish(titled.id, ORGANIZER)
    service.publish(described.id, ORGANIZER)

    found = service.search(query="python")

    assert {event.id for event in found} == {titled.id, described.id}


def test_search_returns_published_only() -> None:
    service = make_service()
    service.create(create_request())

    assert service.search() == []
