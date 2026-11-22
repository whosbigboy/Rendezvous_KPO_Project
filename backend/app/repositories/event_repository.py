from typing import Protocol
from uuid import UUID

from app.models.event import Event


class EventRepository(Protocol):
    def add(self, event: Event) -> Event: ...

    def get(self, event_id: UUID) -> Event | None: ...

    def save(self, event: Event) -> Event: ...

    def list_published(self) -> list[Event]: ...


class InMemoryEventRepository:
    """Temporary adapter; replace it with a PostgreSQL implementation."""

    def __init__(self) -> None:
        self._events: dict[UUID, Event] = {}

    def add(self, event: Event) -> Event:
        self._events[event.id] = event
        return event

    def get(self, event_id: UUID) -> Event | None:
        return self._events.get(event_id)

    def save(self, event: Event) -> Event:
        if event.id not in self._events:
            raise KeyError(event.id)
        self._events[event.id] = event
        return event

    def list_published(self) -> list[Event]:
        return [event for event in self._events.values() if event.status.value == "published"]
