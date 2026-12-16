"""Тесты SQL-репозиториев и миграций.

Хранилище проверяется на SQLite в памяти: схема одинаковая с PostgreSQL
(строковые UUID, частичный уникальный индекс), но тест не требует сервера.
Отдельный тест прогоняет Alembic `upgrade → downgrade → upgrade`.
"""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine, inspect, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.db.tables  # noqa: F401  # регистрирует таблицы
from app.db.base import Base
from app.db.tables import BookingRow
from app.models.booking import Booking, BookingStatus
from app.models.event import Event, EventStatus
from app.models.like import Like
from app.models.notification import Notification, NotificationKind
from app.models.subscription import Subscription
from app.models.user import User, UserRole
from app.repositories.sql import (
    SqlBookingRepository,
    SqlEventRepository,
    SqlLikeRepository,
    SqlNotificationRepository,
    SqlRevokedTokenRepository,
    SqlSubscriptionRepository,
    SqlUserRepository,
)
from app.services.errors import ConflictError


@pytest.fixture
def session() -> Session:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, expire_on_commit=False)
    with factory() as db_session:
        yield db_session
        db_session.rollback()
    engine.dispose()


def make_user(email: str = "user@example.com", role: UserRole = UserRole.USER) -> User:
    return User(email=email, name="Тест", password_hash="hash", role=role)


def make_event(organizer_id, **overrides) -> Event:
    payload = {
        "organizer_id": organizer_id,
        "title": "Встреча",
        "starts_at": datetime.now(UTC) + timedelta(days=3),
        "capacity": 10,
    }
    payload.update(overrides)
    return Event(**payload)


def test_user_repository_roundtrip(session: Session) -> None:
    repository = SqlUserRepository(session)
    user = make_user()

    repository.add(user)

    stored = repository.get(user.id)
    assert stored is not None
    assert stored.email == user.email
    assert stored.role is UserRole.USER
    assert stored.created_at.tzinfo is not None
    assert repository.get_by_email("user@example.com") is not None
    assert [item.id for item in repository.list()] == [user.id]


def test_user_repository_rejects_duplicate_email(session: Session) -> None:
    repository = SqlUserRepository(session)
    repository.add(make_user("dup@example.com"))

    with pytest.raises(ValueError, match="already exists"):
        repository.add(make_user("dup@example.com"))


def test_event_repository_crud_and_queries(session: Session) -> None:
    users = SqlUserRepository(session)
    organizer = make_user("org@example.com", UserRole.ORGANIZER)
    users.add(organizer)
    repository = SqlEventRepository(session)

    event = repository.add(make_event(organizer.id, title="Митап"))
    assert repository.get(event.id) is not None
    assert repository.list_published() == []

    published = repository.save(Event(**{**event.__dict__, "status": EventStatus.PUBLISHED}))
    assert published.status is EventStatus.PUBLISHED
    assert [item.id for item in repository.list_published()] == [event.id]
    assert [item.id for item in repository.list_by_organizer(organizer.id)] == [event.id]
    assert repository.list_by_organizer(uuid4()) == []

    updated = repository.save(Event(**{**published.__dict__, "capacity": 42}))
    assert repository.get(updated.id).capacity == 42


def test_event_repository_save_unknown_event(session: Session) -> None:
    repository = SqlEventRepository(session)
    with pytest.raises(KeyError):
        repository.save(make_event(uuid4()))


def test_booking_repository_counts_only_active(session: Session) -> None:
    users = SqlUserRepository(session)
    organizer = make_user("org@example.com", UserRole.ORGANIZER)
    visitor = make_user("visitor@example.com")
    users.add(organizer)
    users.add(visitor)

    events = SqlEventRepository(session)
    event = events.add(make_event(organizer.id))
    repository = SqlBookingRepository(session)

    booking = repository.add(Booking(event_id=event.id, user_id=visitor.id))
    assert repository.count_active(event.id) == 1
    assert repository.find_active(event.id, visitor.id).id == booking.id
    assert repository.find_active(event.id, organizer.id) is None

    repository.save(Booking(**{**booking.__dict__, "status": BookingStatus.CANCELLED}))
    assert repository.count_active(event.id) == 0
    assert repository.find_active(event.id, visitor.id) is None
    assert len(repository.list_by_event(event.id, active_only=False)) == 1
    assert repository.list_by_user(visitor.id) == []


def test_booking_repository_blocks_second_active_booking(session: Session) -> None:
    users = SqlUserRepository(session)
    organizer = make_user("org@example.com", UserRole.ORGANIZER)
    visitor = make_user("visitor@example.com")
    users.add(organizer)
    users.add(visitor)
    event = SqlEventRepository(session).add(make_event(organizer.id))

    repository = SqlBookingRepository(session)
    repository.add(Booking(event_id=event.id, user_id=visitor.id))
    session.commit()

    with pytest.raises(ConflictError, match="already booked"):
        repository.add(Booking(event_id=event.id, user_id=visitor.id))
    # Сессия откачена обработчиком, но первая бронь была зафиксирована.
    assert repository.count_active(event.id) == 1


def test_subscription_repository_pair_is_unique(session: Session) -> None:
    users = SqlUserRepository(session)
    organizer = make_user("org@example.com", UserRole.ORGANIZER)
    follower = make_user("follower@example.com")
    users.add(organizer)
    users.add(follower)

    repository = SqlSubscriptionRepository(session)
    repository.add(Subscription(follower_id=follower.id, organizer_id=organizer.id))

    stored = repository.get(follower.id, organizer.id)
    assert stored is not None
    assert [item.organizer_id for item in repository.list_by_follower(follower.id)] == [
        organizer.id
    ]
    assert [item.follower_id for item in repository.list_by_organizer(organizer.id)] == [
        follower.id
    ]

    repository.remove(follower.id, organizer.id)
    assert repository.get(follower.id, organizer.id) is None
    assert repository.list_by_follower(follower.id) == []


def test_like_repository_counts_and_lists(session: Session) -> None:
    users = SqlUserRepository(session)
    organizer = make_user("org@example.com", UserRole.ORGANIZER)
    visitor = make_user("visitor@example.com")
    users.add(organizer)
    users.add(visitor)
    event = SqlEventRepository(session).add(make_event(organizer.id))

    repository = SqlLikeRepository(session)
    repository.add(Like(event_id=event.id, user_id=visitor.id))

    assert repository.get(event.id, visitor.id) is not None
    assert repository.count_by_event(event.id) == 1
    assert repository.list_event_ids(visitor.id) == [event.id]

    repository.remove(event.id, visitor.id)
    assert repository.get(event.id, visitor.id) is None
    assert repository.count_by_event(event.id) == 0


def test_notification_repository_read_state(session: Session) -> None:
    users = SqlUserRepository(session)
    user = make_user()
    users.add(user)
    repository = SqlNotificationRepository(session)
    first = repository.add(
        Notification(user_id=user.id, kind=NotificationKind.EVENT_PUBLISHED, message="первое")
    )
    repository.add(
        Notification(user_id=user.id, kind=NotificationKind.EVENT_PUBLISHED, message="второе")
    )

    assert repository.count_unread(user.id) == 2
    assert len(repository.list_by_user(user.id)) == 2

    repository.save(replace(first, read_at=datetime.now(UTC)))
    assert repository.count_unread(user.id) == 1
    assert repository.get(first.id).read_at is not None

    with pytest.raises(KeyError):
        repository.save(
            Notification(user_id=user.id, kind=NotificationKind.EVENT_PUBLISHED, message="третье")
        )


def test_migrations_upgrade_downgrade_upgrade(tmp_path, monkeypatch) -> None:
    url = f"sqlite:///{(tmp_path / 'migrations.db').as_posix()}"
    monkeypatch.setenv("ALEMBIC_DATABASE_URL", url)
    config = Config("alembic.ini")

    command.upgrade(config, "head")
    engine = create_engine(url)
    assert set(inspect(engine).get_table_names()) >= {
        "users",
        "events",
        "bookings",
        "subscriptions",
        "likes",
        "notifications",
        "revoked_tokens",
        "alembic_version",
    }

    command.downgrade(config, "base")
    assert "users" not in inspect(engine).get_table_names()

    command.upgrade(config, "head")
    with engine.connect() as connection:
        version = connection.execute(select(BookingRow.id)).all()
    assert version == []
    engine.dispose()


def test_revoked_token_repository_keeps_only_live_entries(session: Session) -> None:
    repository = SqlRevokedTokenRepository(session)
    now = datetime.now(UTC)

    repository.add("live-token", now + timedelta(hours=1))
    repository.add("expired-token", now - timedelta(hours=1))

    assert repository.is_revoked("live-token") is True
    assert repository.is_revoked("expired-token") is False
    assert repository.is_revoked("never-issued") is False


def test_booking_repository_lock_event_is_noop_on_sqlite(session: Session) -> None:
    users = SqlUserRepository(session)
    organizer = make_user("org@example.com", UserRole.ORGANIZER)
    users.add(organizer)
    event = SqlEventRepository(session).add(make_event(organizer.id))

    SqlBookingRepository(session).lock_event(event.id)

    assert SqlEventRepository(session).get(event.id) is not None
