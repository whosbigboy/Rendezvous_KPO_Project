from dataclasses import replace
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import (
    get_booking_repository,
    get_booking_service,
    get_current_user,
    get_event_repository,
    get_event_service,
    get_like_service,
    get_notification_service,
    get_optional_user,
    get_subscription_repository,
    get_subscription_service,
    get_user_repository,
)
from app.api.pagination import Page, paginate
from app.api.presenters import event_to_response
from app.models.event import EventStatus
from app.models.user import User
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.repositories.subscription_repository import SubscriptionRepository
from app.repositories.user_repository import UserRepository
from app.schemas.booking import BookingResponse, MyBookingResponse
from app.schemas.event import EventCountsResponse, EventResponse
from app.schemas.notification import NotificationResponse, UnreadCountResponse
from app.schemas.subscription import SubscriptionResponse
from app.schemas.user import (
    OrganizerResponse,
    UpdateProfileRequest,
    UserPublicResponse,
    UserResponse,
)
from app.services.booking_service import BookingService
from app.services.errors import NotFoundError, UnauthorizedError
from app.services.event_service import EventService
from app.services.like_service import LikeService
from app.services.notification_service import NotificationService
from app.services.subscription_service import SubscriptionService

router = APIRouter(prefix="/users", tags=["users"])

Limit = Annotated[int, Query(ge=1, le=100, description="Размер страницы")]
Offset = Annotated[int, Query(ge=0, description="Смещение от начала списка")]


@router.get("/me", response_model=UserResponse)
def read_me(user: Annotated[User, Depends(get_current_user)]) -> UserResponse:
    return UserResponse.model_validate(user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    data: UpdateProfileRequest,
    user: Annotated[User, Depends(get_current_user)],
    users: Annotated[UserRepository, Depends(get_user_repository)],
) -> UserResponse:
    """В профиле меняется только имя."""
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    updated = user
    if "name" in changes:
        updated = replace(updated, name=str(changes["name"]).strip())
    users.save(updated)
    return UserResponse.model_validate(updated)


@router.get("/me/bookings", response_model=Page[MyBookingResponse])
def my_bookings(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    limit: Limit = 10,
    offset: Offset = 0,
) -> Page[MyBookingResponse]:
    items: list[MyBookingResponse] = []
    for booking in service.list_for_user(user.id):
        event = events.get(booking.event_id)
        if event is None:
            continue
        items.append(
            MyBookingResponse(
                booking=BookingResponse.model_validate(booking),
                event=event_to_response(event, bookings.count_active(event.id)),
            )
        )
    return paginate(items, limit, offset)


@router.get("/me/subscriptions", response_model=Page[SubscriptionResponse])
def my_subscriptions(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SubscriptionService, Depends(get_subscription_service)],
    limit: Limit = 6,
    offset: Offset = 0,
) -> Page[SubscriptionResponse]:
    items = [
        SubscriptionResponse(
            organizer=UserPublicResponse.model_validate(organizer),
            created_at=subscription.created_at,
        )
        for subscription, organizer in service.list_for_follower(user.id)
    ]
    return paginate(items, limit, offset)


@router.get("/me/followers", response_model=Page[UserPublicResponse])
def my_followers(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SubscriptionService, Depends(get_subscription_service)],
    limit: Limit = 10,
    offset: Offset = 0,
) -> Page[UserPublicResponse]:
    items = [UserPublicResponse.model_validate(follower) for follower in service.followers(user.id)]
    return paginate(items, limit, offset)


@router.get("/me/visits", response_model=Page[EventResponse])
def my_visits(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
    limit: Limit = 6,
    offset: Offset = 0,
) -> Page[EventResponse]:
    """История посещений: прошедшие мероприятия, на которые была бронь."""
    items: list[EventResponse] = []
    for _, event in service.list_visits(user.id):
        like_count, liked_by_me = likes.state(event.id, user.id)
        items.append(
            event_to_response(
                event,
                bookings.count_active(event.id),
                like_count=like_count,
                liked_by_me=liked_by_me,
            )
        )
    return paginate(items, limit, offset)


@router.get("/me/likes", response_model=Page[EventResponse])
def my_likes(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[LikeService, Depends(get_like_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    limit: Limit = 6,
    offset: Offset = 0,
) -> Page[EventResponse]:
    items = [
        event_to_response(
            event,
            bookings.count_active(event.id),
            like_count=service.state(event.id, user.id)[0],
            liked_by_me=True,
        )
        for event in service.liked_events(user.id)
    ]
    return paginate(items, limit, offset)


@router.get("/me/events", response_model=Page[EventResponse])
def my_events(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
    event_type: Annotated[str | None, Query(description="Тип мероприятия")] = None,
    limit: Limit = 6,
    offset: Offset = 0,
) -> Page[EventResponse]:
    """Все встречи автора, включая черновики и отменённые; черновики идут первыми."""
    events = service.list_owned(user.id)
    if event_type:
        events = [event for event in events if event.event_type == event_type]
    items: list[EventResponse] = []
    for event in events:
        like_count, liked_by_me = likes.state(event.id, user.id)
        items.append(
            event_to_response(
                event,
                bookings.count_active(event.id),
                like_count=like_count,
                liked_by_me=liked_by_me,
            )
        )
    return paginate(items, limit, offset)


@router.get("/me/events/summary", response_model=EventCountsResponse)
def my_events_summary(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventCountsResponse:
    events = service.list_owned(user.id)
    return EventCountsResponse(
        draft=sum(1 for event in events if event.status is EventStatus.DRAFT),
        published=sum(1 for event in events if event.status is EventStatus.PUBLISHED),
        cancelled=sum(1 for event in events if event.status is EventStatus.CANCELLED),
    )


@router.get("/me/notifications", response_model=Page[NotificationResponse])
def my_notifications(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[NotificationService, Depends(get_notification_service)],
    unread: Annotated[bool, Query(description="Только непрочитанные")] = False,
    limit: Limit = 10,
    offset: Offset = 0,
) -> Page[NotificationResponse]:
    items = [
        NotificationResponse.model_validate(item)
        for item in service.list_for_user(user.id, limit=100_000)
        if not unread or item.read_at is None
    ]
    return paginate(items, limit, offset)


@router.get("/me/notifications/unread-count", response_model=UnreadCountResponse)
def unread_notifications(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[NotificationService, Depends(get_notification_service)],
) -> UnreadCountResponse:
    return UnreadCountResponse(unread=service.unread_count(user.id))


@router.post("/me/notifications/{notification_id}/read", response_model=NotificationResponse)
def read_notification(
    notification_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[NotificationService, Depends(get_notification_service)],
) -> NotificationResponse:
    return NotificationResponse.model_validate(service.mark_read(user.id, notification_id))


@router.delete("/me/notifications/{notification_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_notification(
    notification_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[NotificationService, Depends(get_notification_service)],
) -> None:
    service.delete(user.id, notification_id)


def _published_count(events: EventRepository, user_id: UUID) -> int:
    return sum(
        1 for event in events.list_by_organizer(user_id) if event.status is EventStatus.PUBLISHED
    )


def _organizer_card(
    user: User,
    events: EventRepository,
    subscriptions: SubscriptionRepository,
) -> OrganizerResponse:
    return OrganizerResponse(
        id=user.id,
        name=user.name,
        events_count=_published_count(events, user.id),
        followers_count=len(subscriptions.list_by_organizer(user.id)),
    )


OrganizerSort = Literal["popular", "events", "name_asc", "name_desc"]


@router.get("/organizers", response_model=Page[OrganizerResponse])
def list_organizers(
    users: Annotated[UserRepository, Depends(get_user_repository)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
    subscriptions: Annotated[SubscriptionRepository, Depends(get_subscription_repository)],
    viewer: Annotated[User | None, Depends(get_optional_user)],
    q: Annotated[str | None, Query(description="Поиск по имени")] = None,
    subscribed: Annotated[bool, Query(description="Только мои подписки")] = False,
    exclude_subscribed: Annotated[
        bool, Query(description="Не показывать авторов, на которых я подписан")
    ] = False,
    sort: Annotated[
        OrganizerSort,
        Query(
            description=(
                "Порядок: popular — по числу подписчиков, events — по числу мероприятий, "
                "name_asc / name_desc — по алфавиту"
            )
        ),
    ] = "popular",
    limit: Limit = 9,
    offset: Offset = 0,
) -> Page[OrganizerResponse]:
    """Каталог авторов: популярность — по числу подписчиков, порядок не зависит от моих подписок."""
    followed: set[UUID] = set()
    if viewer is not None:
        followed = {item.organizer_id for item in subscriptions.list_by_follower(viewer.id)}
    if subscribed:
        if viewer is None:
            raise UnauthorizedError("Authentication required")
        authors = [user for user in users.list() if user.id in followed]
    else:
        authors = [user for user in users.list() if _published_count(events, user.id) > 0]
        if exclude_subscribed:
            authors = [user for user in authors if user.id not in followed]
    if q and q.strip():
        needle = q.strip().casefold()
        authors = [user for user in authors if needle in user.name.casefold()]
    cards = [_organizer_card(user, events, subscriptions) for user in authors]
    if sort == "events":
        ordered = sorted(cards, key=lambda card: (-card.events_count, card.name.casefold()))
    elif sort == "name_asc":
        ordered = sorted(cards, key=lambda card: card.name.casefold())
    elif sort == "name_desc":
        ordered = sorted(cards, key=lambda card: card.name.casefold(), reverse=True)
    else:
        ordered = sorted(cards, key=lambda card: (-card.followers_count, card.name.casefold()))
    return paginate(ordered, limit, offset)


@router.get("/{user_id}", response_model=UserPublicResponse | OrganizerResponse)
def public_profile(
    user_id: UUID,
    users: Annotated[UserRepository, Depends(get_user_repository)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
    subscriptions: Annotated[SubscriptionRepository, Depends(get_subscription_repository)],
) -> UserPublicResponse | OrganizerResponse:
    user = users.get(user_id)
    if user is None:
        raise NotFoundError("User not found")
    if _published_count(events, user.id) > 0:
        return _organizer_card(user, events, subscriptions)
    return UserPublicResponse.model_validate(user)


@router.get("/{user_id}/events", response_model=Page[EventResponse])
def organizer_events(
    user_id: UUID,
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    limit: Limit = 6,
    offset: Offset = 0,
) -> Page[EventResponse]:
    items = [
        event_to_response(event, bookings.count_active(event.id))
        for event in service.list_by_organizer(user_id)
    ]
    return paginate(items, limit, offset)


@router.put("/{user_id}/subscription", status_code=status.HTTP_204_NO_CONTENT)
def subscribe(
    user_id: UUID,
    follower: Annotated[User, Depends(get_current_user)],
    service: Annotated[SubscriptionService, Depends(get_subscription_service)],
) -> None:
    service.subscribe(follower.id, user_id)


@router.delete("/{user_id}/subscription", status_code=status.HTTP_204_NO_CONTENT)
def unsubscribe(
    user_id: UUID,
    follower: Annotated[User, Depends(get_current_user)],
    service: Annotated[SubscriptionService, Depends(get_subscription_service)],
) -> None:
    service.unsubscribe(follower.id, user_id)
