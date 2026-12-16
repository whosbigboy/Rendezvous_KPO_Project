from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID

from app.models.event import Event, EventStatus
from app.models.user import User
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.schemas.event import CreateEventRequest, UpdateEventRequest
from app.services.errors import AccessDeniedError, ConflictError, NotFoundError


class EventService:
    def __init__(self, repository: EventRepository, bookings: BookingRepository) -> None:
        self._repository = repository
        self._bookings = bookings

    def create(self, organizer: User, data: CreateEventRequest) -> Event:
        """Создать встречу может любой вошедший: автор и становится организатором."""
        self._ensure_future(data.starts_at)
        event = Event(
            organizer_id=organizer.id,
            title=data.title.strip(),
            description=data.description.strip(),
            event_type=data.event_type.strip(),
            starts_at=data.starts_at,
            duration_minutes=data.duration_minutes,
            capacity=data.capacity,
            price=data.price,
        )
        return self._repository.add(event)

    def update(self, event_id: UUID, actor: User, data: UpdateEventRequest) -> Event:
        event = self._get_owned(event_id, actor)
        if event.status is EventStatus.CANCELLED:
            raise ConflictError("Cancelled event cannot be edited")

        changes = data.model_dump(exclude_unset=True, exclude_none=True)
        starts_at = changes.get("starts_at")
        if starts_at is not None:
            self._ensure_future(starts_at)
        capacity = changes.get("capacity")
        if capacity is not None and capacity < self._bookings.count_active(event.id):
            raise ConflictError("Capacity cannot be lower than the number of bookings")

        updated = replace(event, **changes)
        return self._repository.save(updated)

    def publish(self, event_id: UUID, actor: User) -> Event:
        event = self._get_owned(event_id, actor)
        if event.status is EventStatus.CANCELLED:
            raise ConflictError("Cancelled event cannot be published")
        if event.status is EventStatus.PUBLISHED:
            raise ConflictError("Event is already published")
        return self._repository.save(replace(event, status=EventStatus.PUBLISHED))

    def cancel(self, event_id: UUID, actor: User) -> Event:
        event = self._get_owned(event_id, actor)
        if event.status is EventStatus.CANCELLED:
            raise ConflictError("Event is already cancelled")
        return self._repository.save(replace(event, status=EventStatus.CANCELLED))

    def get(self, event_id: UUID) -> Event:
        return self._get(event_id)

    def list_by_organizer(self, organizer_id: UUID) -> list[Event]:
        """Публичный профиль организатора показывает только опубликованное."""
        return [
            event
            for event in self._repository.list_by_organizer(organizer_id)
            if event.status is EventStatus.PUBLISHED
        ]

    def list_owned(self, organizer_id: UUID) -> list[Event]:
        """Все встречи автора для личного кабинета: черновики идут первыми."""
        events = self._repository.list_by_organizer(organizer_id)
        drafts = sorted(
            (event for event in events if event.status is EventStatus.DRAFT),
            key=lambda event: event.starts_at,
        )
        rest = sorted(
            (event for event in events if event.status is not EventStatus.DRAFT),
            key=lambda event: event.starts_at,
        )
        return drafts + rest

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

    def _get(self, event_id: UUID) -> Event:
        event = self._repository.get(event_id)
        if event is None:
            raise NotFoundError("Event not found")
        return event

    def _get_owned(self, event_id: UUID, actor: User) -> Event:
        event = self._get(event_id)
        if event.organizer_id != actor.id:
            raise AccessDeniedError("Only the organizer can change this event")
        return event

    @staticmethod
    def _ensure_future(starts_at: datetime) -> None:
        if starts_at.tzinfo is None:
            starts_at = starts_at.replace(tzinfo=UTC)
        if starts_at <= datetime.now(UTC):
            raise ConflictError("Event must start in the future")
