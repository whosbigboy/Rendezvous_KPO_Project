from typing import Protocol
from uuid import UUID

from app.models.booking import Booking, BookingStatus


class BookingRepository(Protocol):
    def lock_event(self, event_id: UUID) -> None:
        """Блокирует строку мероприятия до конца транзакции (защита от гонок)."""
        ...

    def add(self, booking: Booking) -> Booking: ...

    def save(self, booking: Booking) -> Booking: ...

    def get(self, booking_id: UUID) -> Booking | None: ...

    def find_active(self, event_id: UUID, user_id: UUID) -> Booking | None: ...

    def list_by_event(self, event_id: UUID, *, active_only: bool = True) -> list[Booking]: ...

    def list_by_user(self, user_id: UUID, *, active_only: bool = True) -> list[Booking]: ...

    def count_active(self, event_id: UUID) -> int: ...


class InMemoryBookingRepository:
    def __init__(self) -> None:
        self._bookings: dict[UUID, Booking] = {}

    def lock_event(self, event_id: UUID) -> None:
        """В памяти гонок нет: блокировка не нужна."""

    def add(self, booking: Booking) -> Booking:
        self._bookings[booking.id] = booking
        return booking

    def save(self, booking: Booking) -> Booking:
        if booking.id not in self._bookings:
            raise KeyError(booking.id)
        self._bookings[booking.id] = booking
        return booking

    def get(self, booking_id: UUID) -> Booking | None:
        return self._bookings.get(booking_id)

    def find_active(self, event_id: UUID, user_id: UUID) -> Booking | None:
        for booking in self._bookings.values():
            if (
                booking.event_id == event_id
                and booking.user_id == user_id
                and booking.status is BookingStatus.ACTIVE
            ):
                return booking
        return None

    def list_by_event(self, event_id: UUID, *, active_only: bool = True) -> list[Booking]:
        return [
            booking
            for booking in self._bookings.values()
            if booking.event_id == event_id
            and (not active_only or booking.status is BookingStatus.ACTIVE)
        ]

    def list_by_user(self, user_id: UUID, *, active_only: bool = True) -> list[Booking]:
        return [
            booking
            for booking in self._bookings.values()
            if booking.user_id == user_id
            and (not active_only or booking.status is BookingStatus.ACTIVE)
        ]

    def count_active(self, event_id: UUID) -> int:
        return len(self.list_by_event(event_id))
