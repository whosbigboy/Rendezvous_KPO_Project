from collections.abc import Iterator
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import decode_access_token
from app.db.session import database
from app.models.user import User, UserRole
from app.repositories.booking_repository import BookingRepository, InMemoryBookingRepository
from app.repositories.event_repository import EventRepository, InMemoryEventRepository
from app.repositories.like_repository import InMemoryLikeRepository, LikeRepository
from app.repositories.notification_repository import (
    InMemoryNotificationRepository,
    NotificationRepository,
)
from app.repositories.revoked_token_repository import (
    InMemoryRevokedTokenRepository,
    RevokedTokenRepository,
)
from app.repositories.sql import (
    SqlBookingRepository,
    SqlEventRepository,
    SqlLikeRepository,
    SqlNotificationRepository,
    SqlRevokedTokenRepository,
    SqlSubscriptionRepository,
    SqlUserRepository,
)
from app.repositories.subscription_repository import (
    InMemorySubscriptionRepository,
    SubscriptionRepository,
)
from app.repositories.user_repository import InMemoryUserRepository, UserRepository
from app.services.auth_service import AuthService
from app.services.booking_service import BookingService
from app.services.errors import AccessDeniedError, UnauthorizedError
from app.services.event_service import EventService
from app.services.like_service import LikeService
from app.services.notification_service import NotificationService
from app.services.subscription_service import SubscriptionService

# In-memory-хранилища используются, когда DATABASE_URL не задан, и в тестах,
# которые подменяют репозитории через app.dependency_overrides.
_events: EventRepository = InMemoryEventRepository()
_users: UserRepository = InMemoryUserRepository()
_bookings: BookingRepository = InMemoryBookingRepository()
_subscriptions: SubscriptionRepository = InMemorySubscriptionRepository()
_likes: LikeRepository = InMemoryLikeRepository()
_notifications: NotificationRepository = InMemoryNotificationRepository()
_revoked_tokens: RevokedTokenRepository = InMemoryRevokedTokenRepository()

bearer_scheme = HTTPBearer(auto_error=False)


def get_session() -> Iterator[Session | None]:
    """Сессия на запрос: коммит при успехе, откат при исключении."""
    if not database.enabled:
        yield None
        return
    session = database.session_factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


SessionDep = Annotated[Session | None, Depends(get_session)]


def get_event_repository(session: SessionDep) -> EventRepository:
    return _events if session is None else SqlEventRepository(session)


def get_user_repository(session: SessionDep) -> UserRepository:
    return _users if session is None else SqlUserRepository(session)


def get_booking_repository(session: SessionDep) -> BookingRepository:
    return _bookings if session is None else SqlBookingRepository(session)


def get_subscription_repository(session: SessionDep) -> SubscriptionRepository:
    return _subscriptions if session is None else SqlSubscriptionRepository(session)


def get_like_repository(session: SessionDep) -> LikeRepository:
    return _likes if session is None else SqlLikeRepository(session)


def get_notification_repository(session: SessionDep) -> NotificationRepository:
    return _notifications if session is None else SqlNotificationRepository(session)


def get_revoked_token_repository(session: SessionDep) -> RevokedTokenRepository:
    return _revoked_tokens if session is None else SqlRevokedTokenRepository(session)


def get_event_service(
    events: Annotated[EventRepository, Depends(get_event_repository)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> EventService:
    return EventService(events, bookings)


def get_auth_service(
    users: Annotated[UserRepository, Depends(get_user_repository)],
    revoked: Annotated[RevokedTokenRepository, Depends(get_revoked_token_repository)],
) -> AuthService:
    return AuthService(users, revoked)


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


def get_like_service(
    events: Annotated[EventRepository, Depends(get_event_repository)],
    likes: Annotated[LikeRepository, Depends(get_like_repository)],
) -> LikeService:
    return LikeService(events, likes)


def get_notification_service(
    subscriptions: Annotated[SubscriptionRepository, Depends(get_subscription_repository)],
    notifications: Annotated[NotificationRepository, Depends(get_notification_repository)],
) -> NotificationService:
    return NotificationService(subscriptions, notifications)


def get_optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    users: Annotated[UserRepository, Depends(get_user_repository)],
    revoked: Annotated[RevokedTokenRepository, Depends(get_revoked_token_repository)],
) -> User | None:
    """Пользователь, если токен передан и валиден; иначе запрос анонимный."""
    if credentials is None:
        return None
    try:
        payload = decode_access_token(
            credentials.credentials, settings.secret_key, settings.token_issuer
        )
        user_id = UUID(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None
    if _is_revoked(payload, revoked):
        return None
    return users.get(user_id)


def get_token_payload(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    revoked: Annotated[RevokedTokenRepository, Depends(get_revoked_token_repository)],
) -> dict[str, object]:
    """Расшифрованные claims токена; отозванный токен не принимается."""
    if credentials is None:
        raise UnauthorizedError("Authentication required")
    try:
        payload = decode_access_token(
            credentials.credentials, settings.secret_key, settings.token_issuer
        )
    except jwt.PyJWTError as error:
        raise UnauthorizedError("Invalid or expired token") from error
    if _is_revoked(payload, revoked):
        raise UnauthorizedError("Token has been revoked")
    return payload


def get_current_user(
    payload: Annotated[dict[str, object], Depends(get_token_payload)],
    users: Annotated[UserRepository, Depends(get_user_repository)],
) -> User:
    try:
        user_id = UUID(str(payload["sub"]))
    except (KeyError, ValueError) as error:
        raise UnauthorizedError("Invalid or expired token") from error

    user = users.get(user_id)
    if user is None:
        raise UnauthorizedError("User no longer exists")
    return user


def _is_revoked(payload: dict[str, object], revoked: RevokedTokenRepository) -> bool:
    jti = payload.get("jti")
    return not isinstance(jti, str) or revoked.is_revoked(jti)


def require_organizer(
    user: Annotated[User, Depends(get_current_user)],
) -> User:
    if user.role is not UserRole.ORGANIZER:
        raise AccessDeniedError("Only organizers can perform this action")
    return user
