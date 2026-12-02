from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from app.core.security import hash_password
from app.models.booking import Booking, BookingStatus
from app.models.event import Event, EventStatus
from app.models.subscription import Subscription
from app.models.user import User, UserRole
from app.repositories.booking_repository import InMemoryBookingRepository
from app.repositories.event_repository import InMemoryEventRepository
from app.repositories.subscription_repository import InMemorySubscriptionRepository
from app.repositories.user_repository import InMemoryUserRepository
from app.schemas.event import CreateEventRequest, UpdateEventRequest
from app.services.auth_service import AuthService
from app.services.booking_service import BookingService
from app.services.errors import (
    AccessDeniedError,
    ConflictError,
    NotFoundError,
    UnauthorizedError,
)
from app.services.event_service import EventService
from app.services.subscription_service import SubscriptionService


def make_user(role: UserRole = UserRole.ORGANIZER, email: str = "o@example.com") -> User:
    return User(email=email, name="Тест", password_hash=hash_password("secret123"), role=role)


def make_event(organizer_id, **overrides) -> Event:
    payload = {
        "organizer_id": organizer_id,
        "title": "Встреча",
        "starts_at": datetime.now(UTC) + timedelta(days=1),
        "capacity": 2,
        "status": EventStatus.PUBLISHED,
    }
    payload.update(overrides)
    return Event(**payload)


def create_request(**overrides) -> CreateEventRequest:
    payload = {
        "title": "  Meetup  ",
        "description": "  описание  ",
        "event_type": "meetup",
        "starts_at": datetime.now(UTC) + timedelta(days=1),
        "capacity": 3,
        "price": 0,
    }
    payload.update(overrides)
    return CreateEventRequest(**payload)


# --- AuthService ----------------------------------------------------------- #
def test_register_normalizes_email_and_stores_hash() -> None:
    service = AuthService(InMemoryUserRepository())

    user = service.register("  Org@Example.COM ", "  Иван  ", "secret123", UserRole.ORGANIZER)

    assert user.email == "org@example.com"
    assert user.name == "Иван"
    assert user.password_hash != "secret123"
    assert user.password_hash.startswith("pbkdf2_sha256$")


def test_register_rejects_duplicate_email() -> None:
    service = AuthService(InMemoryUserRepository())
    service.register("o@example.com", "Иван", "secret123", UserRole.USER)

    with pytest.raises(ConflictError):
        service.register("O@example.com", "Пётр", "secret123", UserRole.USER)


def test_authenticate_checks_password() -> None:
    service = AuthService(InMemoryUserRepository())
    service.register("o@example.com", "Иван", "secret123", UserRole.USER)

    assert service.authenticate("O@example.com", "secret123").name == "Иван"
    with pytest.raises(UnauthorizedError):
        service.authenticate("o@example.com", "wrong-password")


def test_authenticate_unknown_email() -> None:
    with pytest.raises(UnauthorizedError):
        AuthService(InMemoryUserRepository()).authenticate("none@example.com", "secret123")


# --- EventService ---------------------------------------------------------- #
def test_create_event_requires_organizer_and_trims_fields() -> None:
    events = InMemoryEventRepository()
    service = EventService(events, InMemoryBookingRepository())
    organizer = make_user()
    visitor = make_user(role=UserRole.USER, email="v@example.com")

    event = service.create(organizer, create_request())

    assert event.title == "Meetup"
    assert event.description == "описание"
    assert event.status is EventStatus.DRAFT

    with pytest.raises(AccessDeniedError):
        service.create(visitor, create_request())


def test_create_event_treats_naive_datetime_as_utc() -> None:
    service = EventService(InMemoryEventRepository(), InMemoryBookingRepository())
    naive = (datetime.now(UTC) + timedelta(days=2)).replace(tzinfo=None)

    event = service.create(make_user(), create_request(starts_at=naive))

    assert event.starts_at == naive


def test_create_event_rejects_past_date() -> None:
    service = EventService(InMemoryEventRepository(), InMemoryBookingRepository())

    with pytest.raises(ConflictError, match="future"):
        service.create(
            make_user(), create_request(starts_at=datetime.now(UTC) - timedelta(minutes=1))
        )


def test_update_event_requires_owner_and_ignores_unset_fields() -> None:
    events = InMemoryEventRepository()
    bookings = InMemoryBookingRepository()
    service = EventService(events, bookings)
    organizer = make_user()
    event = service.create(organizer, create_request())

    updated = service.update(event.id, organizer, UpdateEventRequest(price=700))

    assert updated.price == 700
    assert updated.title == event.title

    with pytest.raises(AccessDeniedError):
        service.update(event.id, make_user(email="other@example.com"), UpdateEventRequest(price=1))


def test_update_event_rejects_capacity_below_bookings() -> None:
    events = InMemoryEventRepository()
    bookings = InMemoryBookingRepository()
    service = EventService(events, bookings)
    organizer = make_user()
    event = service.create(organizer, create_request(capacity=5))
    bookings.add(Booking(event_id=event.id, user_id=make_user(role=UserRole.USER).id))
    bookings.add(
        Booking(event_id=event.id, user_id=make_user(role=UserRole.USER, email="2@example.com").id)
    )

    with pytest.raises(ConflictError, match="Capacity"):
        service.update(event.id, organizer, UpdateEventRequest(capacity=1))


def test_update_and_cancel_rules() -> None:
    events = InMemoryEventRepository()
    service = EventService(events, InMemoryBookingRepository())
    organizer = make_user()
    event = service.create(organizer, create_request())
    cancelled = service.cancel(event.id, organizer)

    with pytest.raises(ConflictError):
        service.update(event.id, organizer, UpdateEventRequest(title="Поздно"))
    with pytest.raises(ConflictError):
        service.cancel(event.id, organizer)
    with pytest.raises(ConflictError):
        service.publish(event.id, organizer)

    assert cancelled.status is EventStatus.CANCELLED


def test_get_and_list_by_organizer() -> None:
    events = InMemoryEventRepository()
    service = EventService(events, InMemoryBookingRepository())
    organizer = make_user()
    published = service.publish(service.create(organizer, create_request()).id, organizer)
    service.create(organizer, create_request(title="Черновик"))

    assert service.get(published.id) == published
    assert [event.title for event in service.list_by_organizer(organizer.id)] == ["Meetup"]

    with pytest.raises(NotFoundError):
        service.get(uuid4())


def test_search_matches_title_and_description_case_insensitively() -> None:
    events = InMemoryEventRepository()
    service = EventService(events, InMemoryBookingRepository())
    organizer = make_user()
    titled = service.create(organizer, create_request(title="Python Meetup"))
    described = service.create(organizer, create_request(title="Другое", description="Про PYTHON"))
    service.publish(titled.id, organizer)
    service.publish(described.id, organizer)
    service.create(organizer, create_request(title="Черновик"))

    found = service.search(query="python")

    assert {event.id for event in found} == {titled.id, described.id}


# --- BookingService -------------------------------------------------------- #
def make_booking_service():
    events = InMemoryEventRepository()
    bookings = InMemoryBookingRepository()
    return BookingService(events, bookings), events, bookings


def test_book_checks_published_status_and_capacity() -> None:
    service, events, _ = make_booking_service()
    organizer = make_user()
    visitor_id = make_user(role=UserRole.USER).id
    draft = events.add(make_event(organizer.id, status=EventStatus.DRAFT))
    full = events.add(make_event(organizer.id, capacity=1, title="Полное"))
    service.book(full.id, visitor_id)

    with pytest.raises(ConflictError, match="published"):
        service.book(draft.id, visitor_id)
    with pytest.raises(ConflictError, match="No seats"):
        service.book(full.id, uuid4())


def test_book_rejects_duplicates_and_started_events() -> None:
    service, events, _ = make_booking_service()
    organizer = make_user()
    visitor_id = make_user(role=UserRole.USER).id
    event = events.add(make_event(organizer.id))
    service.book(event.id, visitor_id)

    with pytest.raises(ConflictError, match="already booked"):
        service.book(event.id, visitor_id)

    started = events.add(make_event(organizer.id, starts_at=datetime.now(UTC) - timedelta(hours=1)))
    with pytest.raises(ConflictError, match="already started"):
        service.book(started.id, visitor_id)


def test_cancel_booking_and_missing_booking() -> None:
    service, events, _ = make_booking_service()
    organizer = make_user()
    visitor_id = make_user(role=UserRole.USER).id
    event = events.add(make_event(organizer.id))
    service.book(event.id, visitor_id)

    cancelled = service.cancel(event.id, visitor_id)

    assert cancelled.status is BookingStatus.CANCELLED
    assert service.booked_count(event.id) == 0
    with pytest.raises(NotFoundError):
        service.cancel(event.id, visitor_id)


def test_list_for_event_is_owner_only() -> None:
    service, events, _ = make_booking_service()
    organizer = make_user()
    event = events.add(make_event(organizer.id))

    assert service.list_for_event(event.id, organizer.id) == []
    with pytest.raises(AccessDeniedError):
        service.list_for_event(event.id, uuid4())
    with pytest.raises(NotFoundError):
        service.book(uuid4(), uuid4())


# --- SubscriptionService --------------------------------------------------- #
def make_subscription_service():
    users = InMemoryUserRepository()
    subscriptions = InMemorySubscriptionRepository()
    return SubscriptionService(users, subscriptions), users, subscriptions


def test_subscribe_is_idempotent_and_returns_organizer() -> None:
    service, users, subscriptions = make_subscription_service()
    organizer = users.add(make_user())
    follower = users.add(make_user(role=UserRole.USER, email="f@example.com"))

    first = service.subscribe(follower.id, organizer.id)
    second = service.subscribe(follower.id, organizer.id)

    assert first == second
    assert len(subscriptions.list_by_follower(follower.id)) == 1
    assert [item[1].id for item in service.list_for_follower(follower.id)] == [organizer.id]


def test_subscribe_rejects_self_and_regular_user() -> None:
    service, users, _ = make_subscription_service()
    organizer = users.add(make_user())
    visitor = users.add(make_user(role=UserRole.USER, email="v@example.com"))

    with pytest.raises(ConflictError, match="yourself"):
        service.subscribe(organizer.id, organizer.id)
    with pytest.raises(ConflictError, match="not an organizer"):
        service.subscribe(organizer.id, visitor.id)
    with pytest.raises(NotFoundError):
        service.subscribe(visitor.id, uuid4())


def test_unsubscribe_and_followers() -> None:
    service, users, _ = make_subscription_service()
    organizer = users.add(make_user())
    follower = users.add(make_user(role=UserRole.USER, email="f@example.com"))
    service.subscribe(follower.id, organizer.id)

    assert [user.id for user in service.followers(organizer.id)] == [follower.id]

    service.unsubscribe(follower.id, organizer.id)
    service.unsubscribe(follower.id, organizer.id)

    assert service.followers(organizer.id) == []


def test_subscription_with_missing_organizer_is_skipped_in_listing() -> None:
    service, users, subscriptions = make_subscription_service()
    follower = users.add(make_user(role=UserRole.USER))
    subscriptions.add(Subscription(follower_id=follower.id, organizer_id=uuid4()))

    assert service.list_for_follower(follower.id) == []
    assert service.followers(uuid4()) == []


def test_replace_keeps_status_for_dataclass_copy() -> None:
    organizer_id = uuid4()
    event = make_event(organizer_id)
    updated = replace(event, status=EventStatus.CANCELLED)

    assert event.status is EventStatus.PUBLISHED
    assert updated.status is EventStatus.CANCELLED
