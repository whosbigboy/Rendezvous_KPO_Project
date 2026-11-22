from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

import pytest

from app.models.event import Event, EventStatus
from app.repositories.event_repository import InMemoryEventRepository


def make_event(**overrides: Any) -> Event:
    payload: dict[str, Any] = {
        "organizer_id": "organizer-1",
        "title": "Meetup",
        "starts_at": datetime.now(UTC) + timedelta(days=1),
        "capacity": 5,
    }
    payload.update(overrides)
    return Event(**payload)


def test_add_and_get_event() -> None:
    repository = InMemoryEventRepository()
    event = repository.add(make_event())

    assert repository.get(event.id) is event
    assert repository.get(uuid4()) is None


def test_save_updates_existing_event() -> None:
    repository = InMemoryEventRepository()
    event = repository.add(make_event())

    event.status = EventStatus.PUBLISHED
    saved = repository.save(event)
    stored = repository.get(event.id)

    assert saved is event
    assert stored is not None
    assert stored.status is EventStatus.PUBLISHED


def test_save_unknown_event_raises_key_error() -> None:
    repository = InMemoryEventRepository()

    with pytest.raises(KeyError):
        repository.save(make_event())


def test_list_published_filters_drafts_and_cancelled() -> None:
    repository = InMemoryEventRepository()
    published = repository.add(make_event(title="Published", status=EventStatus.PUBLISHED))
    repository.add(make_event(title="Draft"))
    repository.add(make_event(title="Cancelled", status=EventStatus.CANCELLED))

    assert repository.list_published() == [published]
