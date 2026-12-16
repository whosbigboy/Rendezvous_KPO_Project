from collections.abc import Iterator
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import (
    get_booking_repository,
    get_event_repository,
    get_like_repository,
    get_notification_repository,
    get_revoked_token_repository,
    get_subscription_repository,
    get_user_repository,
)
from app.main import app
from app.repositories.booking_repository import InMemoryBookingRepository
from app.repositories.event_repository import InMemoryEventRepository
from app.repositories.like_repository import InMemoryLikeRepository
from app.repositories.notification_repository import InMemoryNotificationRepository
from app.repositories.revoked_token_repository import InMemoryRevokedTokenRepository
from app.repositories.subscription_repository import InMemorySubscriptionRepository
from app.repositories.user_repository import InMemoryUserRepository


@pytest.fixture
def repositories() -> SimpleNamespace:
    """Свежие хранилища на каждый тест: тесты не зависят от порядка запуска."""
    return SimpleNamespace(
        events=InMemoryEventRepository(),
        users=InMemoryUserRepository(),
        bookings=InMemoryBookingRepository(),
        subscriptions=InMemorySubscriptionRepository(),
        likes=InMemoryLikeRepository(),
        notifications=InMemoryNotificationRepository(),
        revoked_tokens=InMemoryRevokedTokenRepository(),
    )


@pytest.fixture
def client(repositories: SimpleNamespace) -> Iterator[TestClient]:
    app.dependency_overrides[get_event_repository] = lambda: repositories.events
    app.dependency_overrides[get_user_repository] = lambda: repositories.users
    app.dependency_overrides[get_booking_repository] = lambda: repositories.bookings
    app.dependency_overrides[get_subscription_repository] = lambda: repositories.subscriptions
    app.dependency_overrides[get_like_repository] = lambda: repositories.likes
    app.dependency_overrides[get_notification_repository] = lambda: repositories.notifications
    app.dependency_overrides[get_revoked_token_repository] = lambda: repositories.revoked_tokens
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
