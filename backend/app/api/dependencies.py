from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.config import settings
from app.core.security import decode_access_token
from app.models.user import User, UserRole
from app.repositories.booking_repository import BookingRepository, InMemoryBookingRepository
from app.repositories.event_repository import EventRepository, InMemoryEventRepository
from app.repositories.subscription_repository import (
    InMemorySubscriptionRepository,
    SubscriptionRepository,
)
from app.repositories.user_repository import InMemoryUserRepository, UserRepository
from app.services.auth_service import AuthService
from app.services.booking_service import BookingService
from app.services.errors import AccessDeniedError, UnauthorizedError
from app.services.event_service import EventService
from app.services.subscription_service import SubscriptionService

# Один экземпляр на процесс: тесты подменяют репозитории через
# app.dependency_overrides, поэтому состояние не протекает между тестами.
_events: EventRepository = InMemoryEventRepository()
_users: UserRepository = InMemoryUserRepository()
_bookings: BookingRepository = InMemoryBookingRepository()
_subscriptions: SubscriptionRepository = InMemorySubscriptionRepository()

bearer_scheme = HTTPBearer(auto_error=False)


def get_event_repository() -> EventRepository:
    return _events


def get_user_repository() -> UserRepository:
    return _users


def get_booking_repository() -> BookingRepository:
    return _bookings


def get_subscription_repository() -> SubscriptionRepository:
    return _subscriptions


def get_event_service(
    events: Annotated[EventRepository, Depends(get_event_repository)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> EventService:
    return EventService(events, bookings)


def get_auth_service(
    users: Annotated[UserRepository, Depends(get_user_repository)],
) -> AuthService:
    return AuthService(users)


def get_booking_service(
    events: Annotated[EventRepository, Depends(get_event_repository)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> BookingService:
    return BookingService(events, bookings)


def get_subscription_service(
    users: Annotated[UserRepository, Depends(get_user_repository)],
    subscriptions: Annotated[SubscriptionRepository, Depends(get_subscription_repository)],
) -> SubscriptionService:
    return SubscriptionService(users, subscriptions)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    users: Annotated[UserRepository, Depends(get_user_repository)],
) -> User:
    if credentials is None:
        raise UnauthorizedError("Authentication required")
    try:
        payload = decode_access_token(
            credentials.credentials, settings.secret_key, settings.token_issuer
        )
        user_id = UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as error:
        raise UnauthorizedError("Invalid or expired token") from error

    user = users.get(user_id)
    if user is None:
        raise UnauthorizedError("User no longer exists")
    return user


def require_organizer(
    user: Annotated[User, Depends(get_current_user)],
) -> User:
    if user.role is not UserRole.ORGANIZER:
        raise AccessDeniedError("Only organizers can perform this action")
    return user
