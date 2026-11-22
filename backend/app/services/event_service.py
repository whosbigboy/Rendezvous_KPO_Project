from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID

from app.models.event import Event, EventStatus
from app.repositories.event_repository import EventRepository
from app.schemas.event import CreateEventRequest, UpdateEventRequest


class EventDomainError(Exception):
    """Базовое исключение предметной области мероприятия."""


class EventNotFoundError(EventDomainError):
    pass


class EventRuleError(EventDomainError):
    pass


class EventService:
    def __init__(self, repository: EventRepository) -> None:
        self._repository = repository

    def create(self, data: CreateEventRequest) -> Event:
        self._ensure_future(data.starts_at)
        event = Event(
            organizer_id=data.organizer_id.strip(),
            title=data.title.strip(),
            description=data.description.strip(),
            event_type=data.event_type.strip(),
            starts_at=data.starts_at,
            duration_minutes=data.duration_minutes,
            capacity=data.capacity,
            price=data.price,
        )
        return self._repository.add(event)

    def update(self, event_id: UUID, organizer_id: str, data: UpdateEventRequest) -> Event:
        event = self._get(event_id)
        self._check_organizer(event, organizer_id)
        if event.status is EventStatus.CANCELLED:
            raise EventRuleError("Cancelled event cannot be edited")

        changes = data.model_dump(exclude_unset=True, exclude_none=True)
        starts_at = changes.get("starts_at")
        if starts_at is not None:
            self._ensure_future(starts_at)
        capacity = changes.get("capacity")
        if capacity is not None and capacity < len(event.participant_ids):
            raise EventRuleError("Capacity cannot be lower than the number of participants")

        updated = replace(event, **changes)
        return self._repository.save(updated)

    def publish(self, event_id: UUID, organizer_id: str) -> Event:
        event = self._get(event_id)
        self._check_organizer(event, organizer_id)
        if event.status is EventStatus.CANCELLED:
            raise EventRuleError("Cancelled event cannot be published")
        return self._repository.save(replace(event, status=EventStatus.PUBLISHED))

    def register(self, event_id: UUID, user_id: str) -> Event:
        event = self._get(event_id)
        if event.status is not EventStatus.PUBLISHED:
            raise EventRuleError("Only published events accept registrations")
        user_id = user_id.strip()
        if not user_id:
            raise EventRuleError("User is required")
        if user_id in event.participant_ids:
            raise EventRuleError("User is already registered")
        if len(event.participant_ids) >= event.capacity:
            raise EventRuleError("Event capacity has been reached")
        return self._repository.save(
            replace(event, participant_ids=[*event.participant_ids, user_id])
        )

    def cancel(self, event_id: UUID, organizer_id: str) -> Event:
        event = self._get(event_id)
        self._check_organizer(event, organizer_id)
        if event.status is EventStatus.CANCELLED:
            raise EventRuleError("Event is already cancelled")
        return self._repository.save(replace(event, status=EventStatus.CANCELLED))

    def get(self, event_id: UUID) -> Event:
        return self._get(event_id)

    def search(
        self,
        *,
        event_type: str | None = None,
        starts_after: datetime | None = None,
        starts_before: datetime | None = None,
        query: str | None = None,
    ) -> list[Event]:
        events = self._repository.list_published()
        if event_type:
            events = [event for event in events if event.event_type == event_type]
        if starts_after is not None:
            events = [event for event in events if event.starts_at >= starts_after]
        if starts_before is not None:
            events = [event for event in events if event.starts_at <= starts_before]
        if query:
            needle = query.strip().casefold()
            events = [
                event
                for event in events
                if needle in event.title.casefold() or needle in event.description.casefold()
            ]
        return sorted(events, key=lambda event: event.starts_at)

    def list_published(self) -> list[Event]:
        return self._repository.list_published()

    def _get(self, event_id: UUID) -> Event:
        event = self._repository.get(event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        return event

    @staticmethod
    def _ensure_future(starts_at: datetime) -> None:
        if starts_at.tzinfo is None:
            starts_at = starts_at.replace(tzinfo=UTC)
        if starts_at <= datetime.now(UTC):
            raise EventRuleError("Event must start in the future")

    @staticmethod
    def _check_organizer(event: Event, organizer_id: str) -> None:
        if event.organizer_id != organizer_id.strip():
            raise EventRuleError("Only the organizer can change this event")
