from dataclasses import replace
from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from app.models.booking import Booking, BookingStatus
from app.models.event import Event, EventStatus
from app.models.subscription import Subscription
from app.models.user import User
from app.repositories.booking_repository import InMemoryBookingRepository
from app.repositories.event_repository import InMemoryEventRepository
from app.repositories.subscription_repository import InMemorySubscriptionRepository
from app.repositories.user_repository import InMemoryUserRepository

pytestmark = pytest.mark.unit


def make_event(**overrides) -> Event:
    payload = {
        "organizer_id": uuid4(),
        "title": "Meetup",
        "starts_at": datetime.now(UTC) + timedelta(days=1),
        "capacity": 5,
    }
    payload.update(overrides)
    return Event(**payload)


def test_event_repository_crud_and_queries() -> None:
    repository = InMemoryEventRepository()
    organizer_id = uuid4()
    event = repository.add(make_event(organizer_id=organizer_id))

    assert repository.get(event.id) is event
    assert repository.get(uuid4()) is None

    published = repository.add(
        Event(
            organizer_id=organizer_id,
            title="Published",
            starts_at=event.starts_at,
            capacity=3,
            status=EventStatus.PUBLISHED,
        )
    )
    repository.add(make_event(organizer_id=organizer_id, title="Draft"))

    assert repository.list_published() == [published]
    assert len(repository.list_by_organizer(organizer_id)) == 3
    assert repository.list_by_organizer(uuid4()) == []


def test_event_repository_save_unknown_raises() -> None:
    with pytest.raises(KeyError):
        InMemoryEventRepository().save(make_event())


def test_user_repository_indexes_email() -> None:
    repository = InMemoryUserRepository()
    user = repository.add(User(email="a@b.ru", name="A", password_hash="hash"))

    assert repository.get(user.id) is user
    assert repository.get_by_email("a@b.ru") is user
    assert repository.get_by_email("other@b.ru") is None
    assert repository.list() == [user]

    with pytest.raises(ValueError):
        repository.add(User(email="a@b.ru", name="B", password_hash="hash"))


def test_booking_repository_lifecycle() -> None:
    repository = InMemoryBookingRepository()
    event_id = uuid4()
    user_id = uuid4()
    booking = repository.add(Booking(event_id=event_id, user_id=user_id))

    assert repository.get(booking.id) is booking
    assert repository.find_active(event_id, user_id) is booking
    assert repository.find_active(event_id, uuid4()) is None
    assert repository.count_active(event_id) == 1

    repository.save(replace(booking, status=BookingStatus.CANCELLED))
    assert repository.count_active(event_id) == 0
    assert repository.find_active(event_id, user_id) is None

    second = repository.add(Booking(event_id=event_id, user_id=user_id))
    assert repository.count_active(event_id) == 1
    assert len(repository.list_by_event(event_id, active_only=False)) == 2
    assert repository.list_by_user(user_id) == [second]


def test_booking_repository_save_unknown_raises() -> None:
    with pytest.raises(KeyError):
        InMemoryBookingRepository().save(Booking(event_id=uuid4(), user_id=uuid4()))


def test_subscription_repository_is_unique_pair() -> None:
    repository = InMemorySubscriptionRepository()
    follower_id = uuid4()
    organizer_id = uuid4()

    first = repository.add(Subscription(follower_id=follower_id, organizer_id=organizer_id))
    repository.add(Subscription(follower_id=follower_id, organizer_id=organizer_id))

    assert repository.get(follower_id, organizer_id) is not None
    assert len(repository.list_by_follower(follower_id)) == 1
    assert len(repository.list_by_organizer(organizer_id)) == 1

    repository.remove(follower_id, organizer_id)
    repository.remove(follower_id, organizer_id)

    assert repository.get(follower_id, organizer_id) is None
    assert first.follower_id == follower_id
