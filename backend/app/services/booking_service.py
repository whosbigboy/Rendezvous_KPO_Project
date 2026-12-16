from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID

from app.models.booking import Booking, BookingStatus
from app.models.event import Event, EventStatus
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.services.errors import AccessDeniedError, ConflictError, NotFoundError


class BookingService:
    """Бронирование мест: правила мест, дублей и отмены собраны здесь."""

    def __init__(self, events: EventRepository, bookings: BookingRepository) -> None:
        self._events = events
        self._bookings = bookings

    def book(self, event_id: UUID, user_id: UUID) -> Booking:
        event = self._get_event(event_id)
        if event.status is not EventStatus.PUBLISHED:
            raise ConflictError("Only published events accept bookings")
        starts_at = event.starts_at
        if starts_at.tzinfo is None:
            starts_at = starts_at.replace(tzinfo=UTC)
        if starts_at <= datetime.now(UTC):
            raise ConflictError("Event has already started")
        # Блокировка строки мероприятия сериализует параллельные заявки на места.
        self._bookings.lock_event(event_id)
        if self._bookings.find_active(event_id, user_id) is not None:
            raise ConflictError("You have already booked this event")
        if self._bookings.count_active(event_id) >= event.capacity:
            raise ConflictError("No seats left")
        return self._bookings.add(Booking(event_id=event_id, user_id=user_id))

    def cancel(self, event_id: UUID, user_id: UUID) -> Booking:
        booking = self._bookings.find_active(event_id, user_id)
        if booking is None:
            raise NotFoundError("Active booking not found")
        return self._bookings.save(replace(booking, status=BookingStatus.CANCELLED))

    def list_for_event(self, event_id: UUID, organizer_id: UUID) -> list[Booking]:
        event = self._get_event(event_id)
        if event.organizer_id != organizer_id:
            raise AccessDeniedError("Only the organizer can see the participants")
        return self._bookings.list_by_event(event_id)

    def list_for_user(self, user_id: UUID) -> list[Booking]:
        return self._bookings.list_by_user(user_id)

    def list_visits(self, user_id: UUID) -> list[tuple[Booking, Event]]:
        """История посещений: активные брони на уже начавшиеся мероприятия."""
        now = datetime.now(UTC)
        visits: list[tuple[Booking, Event]] = []
        for booking in self._bookings.list_by_user(user_id):
            event = self._events.get(booking.event_id)
            if event is None:
                continue
            starts_at = (
                event.starts_at
                if event.starts_at.tzinfo is not None
                else event.starts_at.replace(tzinfo=UTC)
            )
            if starts_at <= now:
                visits.append((booking, event))
        return visits

    def booked_count(self, event_id: UUID) -> int:
        return self._bookings.count_active(event_id)

    def _get_event(self, event_id: UUID) -> Event:
        event = self._events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found")
        return event
