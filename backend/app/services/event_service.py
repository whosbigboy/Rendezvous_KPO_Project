from datetime import UTC, datetime
from uuid import UUID

from app.models.event import Event, EventStatus
from app.repositories.event_repository import EventRepository
from app.schemas.event import CreateEventRequest


class EventNotFoundError(Exception):
    pass


class EventRuleError(Exception):
    pass


class EventService:
    def __init__(self, repository: EventRepository) -> None:
        self._repository = repository

    def create(self, data: CreateEventRequest) -> Event:
        if data.starts_at <= datetime.now(UTC):
            raise EventRuleError("Event must start in the future")
        event = Event(
            organizer_id=data.organizer_id.strip(),
            title=data.title.strip(),
            description=data.description.strip(),
            starts_at=data.starts_at,
            capacity=data.capacity,
        )
        return self._repository.add(event)

    def publish(self, event_id: UUID, organizer_id: str) -> Event:
        event = self._get(event_id)
        self._check_organizer(event, organizer_id)
        if event.status is EventStatus.CANCELLED:
            raise EventRuleError("Cancelled event cannot be published")
        event.status = EventStatus.PUBLISHED
        return self._repository.save(event)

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
        event.participant_ids.append(user_id)
        return self._repository.save(event)

    def cancel(self, event_id: UUID, organizer_id: str) -> Event:
        event = self._get(event_id)
        self._check_organizer(event, organizer_id)
        event.status = EventStatus.CANCELLED
        return self._repository.save(event)

    def list_published(self) -> list[Event]:
        return self._repository.list_published()

    def _get(self, event_id: UUID) -> Event:
        event = self._repository.get(event_id)
        if event is None:
            raise EventNotFoundError("Event not found")
        return event

    @staticmethod
    def _check_organizer(event: Event, organizer_id: str) -> None:
        if event.organizer_id != organizer_id:
            raise EventRuleError("Only the organizer can change this event")
