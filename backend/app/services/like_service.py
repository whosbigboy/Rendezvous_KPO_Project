from uuid import UUID

from app.models.event import Event, EventStatus
from app.models.like import Like
from app.repositories.event_repository import EventRepository
from app.repositories.like_repository import LikeRepository
from app.services.errors import ConflictError, NotFoundError


class LikeService:
    """Лайки идемпотентны: повторная отметка не создаёт дубль и не падает."""

    def __init__(self, events: EventRepository, likes: LikeRepository) -> None:
        self._events = events
        self._likes = likes

    def like(self, event_id: UUID, user_id: UUID) -> tuple[int, bool]:
        event = self._get_published(event_id)
        if self._likes.get(event.id, user_id) is None:
            self._likes.add(Like(event_id=event.id, user_id=user_id))
        return self._likes.count_by_event(event.id), True

    def unlike(self, event_id: UUID, user_id: UUID) -> tuple[int, bool]:
        self._get_published(event_id)
        self._likes.remove(event_id, user_id)
        return self._likes.count_by_event(event_id), False

    def state(self, event_id: UUID, user_id: UUID | None) -> tuple[int, bool]:
        liked = user_id is not None and self._likes.get(event_id, user_id) is not None
        return self._likes.count_by_event(event_id), liked

    def liked_events(self, user_id: UUID) -> list[Event]:
        """Понравившиеся мероприятия: только опубликованные, по дате начала."""
        events = [self._events.get(event_id) for event_id in self._likes.list_event_ids(user_id)]
        published = [
            event for event in events if event is not None and event.status is EventStatus.PUBLISHED
        ]
        return sorted(published, key=lambda event: event.starts_at)

    def _get_published(self, event_id: UUID) -> Event:
        event = self._events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found")
        if event.status is not EventStatus.PUBLISHED:
            raise ConflictError("Only published events can be liked")
        return event
