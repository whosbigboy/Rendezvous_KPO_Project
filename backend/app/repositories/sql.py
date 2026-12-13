"""Репозитории на SQLAlchemy.

Домен и SQL разделены: сервисы работают с dataclass-сущностями, здесь они
преобразуются в строки таблиц и обратно. Схема повторяет in-memory-адаптеры,
поэтому подмена хранилища не требует изменений в сервисах.
"""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.db.tables import BookingRow, EventRow, SubscriptionRow, UserRow
from app.models.booking import Booking, BookingStatus
from app.models.event import Event, EventStatus
from app.models.subscription import Subscription
from app.models.user import User, UserRole


def _as_utc(value: datetime) -> datetime:
    """SQLite возвращает naive-даты; домен всегда работает в UTC."""
    return value if value.tzinfo is not None else value.replace(tzinfo=UTC)


def user_to_domain(row: UserRow) -> User:
    return User(
        id=UUID(row.id),
        email=row.email,
        name=row.name,
        password_hash=row.password_hash,
        role=UserRole(row.role),
        created_at=_as_utc(row.created_at),
    )


def event_to_domain(row: EventRow) -> Event:
    return Event(
        id=UUID(row.id),
        organizer_id=UUID(row.organizer_id),
        title=row.title,
        description=row.description,
        event_type=row.event_type,
        starts_at=_as_utc(row.starts_at),
        duration_minutes=row.duration_minutes,
        capacity=row.capacity,
        price=row.price,
        status=EventStatus(row.status),
        created_at=_as_utc(row.created_at),
    )


def booking_to_domain(row: BookingRow) -> Booking:
    return Booking(
        id=UUID(row.id),
        event_id=UUID(row.event_id),
        user_id=UUID(row.user_id),
        status=BookingStatus(row.status),
        created_at=_as_utc(row.created_at),
    )


def subscription_to_domain(row: SubscriptionRow) -> Subscription:
    return Subscription(
        follower_id=UUID(row.follower_id),
        organizer_id=UUID(row.organizer_id),
        created_at=_as_utc(row.created_at),
    )


class SqlUserRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, user: User) -> User:
        exists = self._session.scalar(select(UserRow.id).where(UserRow.email == user.email))
        if exists is not None:
            raise ValueError(f"User with email {user.email} already exists")
        self._session.add(
            UserRow(
                id=str(user.id),
                email=user.email,
                name=user.name,
                password_hash=user.password_hash,
                role=user.role.value,
                created_at=user.created_at,
            )
        )
        self._session.flush()
        return user

    def get(self, user_id: UUID) -> User | None:
        row = self._session.get(UserRow, str(user_id))
        return user_to_domain(row) if row is not None else None

    def get_by_email(self, email: str) -> User | None:
        row = self._session.scalar(select(UserRow).where(UserRow.email == email))
        return user_to_domain(row) if row is not None else None

    def list(self) -> list[User]:
        rows = self._session.scalars(select(UserRow).order_by(UserRow.created_at))
        return [user_to_domain(row) for row in rows]


class SqlEventRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, event: Event) -> Event:
        self._session.add(
            EventRow(
                id=str(event.id),
                organizer_id=str(event.organizer_id),
                title=event.title,
                description=event.description,
                event_type=event.event_type,
                starts_at=event.starts_at,
                duration_minutes=event.duration_minutes,
                capacity=event.capacity,
                price=event.price,
                status=event.status.value,
                created_at=event.created_at,
            )
        )
        self._session.flush()
        return event

    def get(self, event_id: UUID) -> Event | None:
        row = self._session.get(EventRow, str(event_id))
        return event_to_domain(row) if row is not None else None

    def save(self, event: Event) -> Event:
        row = self._session.get(EventRow, str(event.id))
        if row is None:
            raise KeyError(event.id)
        row.title = event.title
        row.description = event.description
        row.event_type = event.event_type
        row.starts_at = event.starts_at
        row.duration_minutes = event.duration_minutes
        row.capacity = event.capacity
        row.price = event.price
        row.status = event.status.value
        self._session.flush()
        return event

    def list_published(self) -> list[Event]:
        rows = self._session.scalars(
            select(EventRow)
            .where(EventRow.status == EventStatus.PUBLISHED.value)
            .order_by(EventRow.starts_at)
        )
        return [event_to_domain(row) for row in rows]

    def list_by_organizer(self, organizer_id: UUID) -> list[Event]:
        rows = self._session.scalars(
            select(EventRow)
            .where(EventRow.organizer_id == str(organizer_id))
            .order_by(EventRow.starts_at)
        )
        return [event_to_domain(row) for row in rows]


class SqlBookingRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, booking: Booking) -> Booking:
        self._session.add(
            BookingRow(
                id=str(booking.id),
                event_id=str(booking.event_id),
                user_id=str(booking.user_id),
                status=booking.status.value,
                created_at=booking.created_at,
            )
        )
        self._session.flush()
        return booking

    def save(self, booking: Booking) -> Booking:
        row = self._session.get(BookingRow, str(booking.id))
        if row is None:
            raise KeyError(booking.id)
        row.status = booking.status.value
        self._session.flush()
        return booking

    def get(self, booking_id: UUID) -> Booking | None:
        row = self._session.get(BookingRow, str(booking_id))
        return booking_to_domain(row) if row is not None else None

    def find_active(self, event_id: UUID, user_id: UUID) -> Booking | None:
        row = self._session.scalar(
            select(BookingRow).where(
                BookingRow.event_id == str(event_id),
                BookingRow.user_id == str(user_id),
                BookingRow.status == BookingStatus.ACTIVE.value,
            )
        )
        return booking_to_domain(row) if row is not None else None

    def list_by_event(self, event_id: UUID, *, active_only: bool = True) -> list[Booking]:
        query = select(BookingRow).where(BookingRow.event_id == str(event_id))
        if active_only:
            query = query.where(BookingRow.status == BookingStatus.ACTIVE.value)
        rows = self._session.scalars(query.order_by(BookingRow.created_at))
        return [booking_to_domain(row) for row in rows]

    def list_by_user(self, user_id: UUID, *, active_only: bool = True) -> list[Booking]:
        query = select(BookingRow).where(BookingRow.user_id == str(user_id))
        if active_only:
            query = query.where(BookingRow.status == BookingStatus.ACTIVE.value)
        rows = self._session.scalars(query.order_by(BookingRow.created_at.desc()))
        return [booking_to_domain(row) for row in rows]

    def count_active(self, event_id: UUID) -> int:
        return (
            self._session.scalar(
                select(func.count())
                .select_from(BookingRow)
                .where(
                    BookingRow.event_id == str(event_id),
                    BookingRow.status == BookingStatus.ACTIVE.value,
                )
            )
            or 0
        )


class SqlSubscriptionRepository:
    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, subscription: Subscription) -> Subscription:
        self._session.add(
            SubscriptionRow(
                follower_id=str(subscription.follower_id),
                organizer_id=str(subscription.organizer_id),
                created_at=subscription.created_at,
            )
        )
        self._session.flush()
        return subscription

    def get(self, follower_id: UUID, organizer_id: UUID) -> Subscription | None:
        row = self._session.get(SubscriptionRow, (str(follower_id), str(organizer_id)))
        return subscription_to_domain(row) if row is not None else None

    def remove(self, follower_id: UUID, organizer_id: UUID) -> None:
        self._session.execute(
            delete(SubscriptionRow).where(
                SubscriptionRow.follower_id == str(follower_id),
                SubscriptionRow.organizer_id == str(organizer_id),
            )
        )
        self._session.flush()

    def list_by_follower(self, follower_id: UUID) -> list[Subscription]:
        rows = self._session.scalars(
            select(SubscriptionRow).where(SubscriptionRow.follower_id == str(follower_id))
        )
        return [subscription_to_domain(row) for row in rows]

    def list_by_organizer(self, organizer_id: UUID) -> list[Subscription]:
        rows = self._session.scalars(
            select(SubscriptionRow).where(SubscriptionRow.organizer_id == str(organizer_id))
        )
        return [subscription_to_domain(row) for row in rows]
