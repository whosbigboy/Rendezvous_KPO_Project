from dataclasses import replace
from typing import Annotated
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
    get_subscription_repository,
    get_subscription_service,
    get_user_repository,
)
from app.api.presenters import event_to_response
from app.models.event import EventStatus
from app.models.user import User, UserRole
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.repositories.subscription_repository import SubscriptionRepository
from app.repositories.user_repository import UserRepository
from app.schemas.booking import BookingResponse, MyBookingResponse
from app.schemas.event import EventResponse
from app.schemas.notification import NotificationResponse, UnreadCountResponse
from app.schemas.subscription import SubscriptionResponse
from app.schemas.user import (
    OrganizerResponse,
    UpdateProfileRequest,
    UserPublicResponse,
    UserResponse,
)
from app.services.booking_service import BookingService
from app.services.errors import ConflictError, NotFoundError
from app.services.event_service import EventService
from app.services.like_service import LikeService
from app.services.notification_service import NotificationService
from app.services.subscription_service import SubscriptionService

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserResponse)
def read_me(user: Annotated[User, Depends(get_current_user)]) -> UserResponse:
    return UserResponse.model_validate(user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    data: UpdateProfileRequest,
    user: Annotated[User, Depends(get_current_user)],
    users: Annotated[UserRepository, Depends(get_user_repository)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
) -> UserResponse:
    """Имя меняется свободно; из организатора в посетителя — только без встреч."""
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    updated = user
    if "name" in changes:
        updated = replace(updated, name=str(changes["name"]).strip())
    new_role = changes.get("role")
    if new_role is not None and new_role is not user.role:
        if new_role is UserRole.USER and events.list_by_organizer(user.id):
            raise ConflictError("Organizer with events cannot become a visitor")
        updated = replace(updated, role=new_role)
    users.save(updated)
    return UserResponse.model_validate(updated)


@router.get("/me/bookings", response_model=list[MyBookingResponse])
def my_bookings(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> list[MyBookingResponse]:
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
    return items


@router.get("/me/subscriptions", response_model=list[SubscriptionResponse])
def my_subscriptions(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SubscriptionService, Depends(get_subscription_service)],
) -> list[SubscriptionResponse]:
    return [
        SubscriptionResponse(
            organizer=UserPublicResponse.model_validate(organizer),
            created_at=subscription.created_at,
        )
        for subscription, organizer in service.list_for_follower(user.id)
    ]


@router.get("/me/followers", response_model=list[UserPublicResponse])
def my_followers(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[SubscriptionService, Depends(get_subscription_service)],
) -> list[UserPublicResponse]:
    return [UserPublicResponse.model_validate(follower) for follower in service.followers(user.id)]


@router.get("/me/visits", response_model=list[EventResponse])
def my_visits(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
) -> list[EventResponse]:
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
    return items


@router.get("/me/likes", response_model=list[EventResponse])
def my_likes(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[LikeService, Depends(get_like_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> list[EventResponse]:
    return [
        event_to_response(
            event,
            bookings.count_active(event.id),
            like_count=service.state(event.id, user.id)[0],
            liked_by_me=True,
        )
        for event in service.liked_events(user.id)
    ]


@router.get("/me/notifications", response_model=list[NotificationResponse])
def my_notifications(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[NotificationService, Depends(get_notification_service)],
    limit: Annotated[int, Query(ge=1, le=200, description="Сколько последних отдать")] = 50,
) -> list[NotificationResponse]:
    return [
        NotificationResponse.model_validate(item)
        for item in service.list_for_user(user.id, limit=limit)
    ]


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


@router.get("/organizers", response_model=list[OrganizerResponse])
def list_organizers(
    users: Annotated[UserRepository, Depends(get_user_repository)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
    subscriptions: Annotated[SubscriptionRepository, Depends(get_subscription_repository)],
) -> list[OrganizerResponse]:
    """Афиша показывает организаторов с числом встреч и подписчиков."""
    cards: list[OrganizerResponse] = []
    for user in users.list():
        if user.role is not UserRole.ORGANIZER:
            continue
        published = [
            event
            for event in events.list_by_organizer(user.id)
            if event.status is EventStatus.PUBLISHED
        ]
        cards.append(
            OrganizerResponse(
                id=user.id,
                name=user.name,
                role=user.role,
                events_count=len(published),
                followers_count=len(subscriptions.list_by_organizer(user.id)),
            )
        )
    return sorted(cards, key=lambda card: (-card.followers_count, card.name))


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
    if user.role is UserRole.ORGANIZER:
        published = [
            event
            for event in events.list_by_organizer(user.id)
            if event.status is EventStatus.PUBLISHED
        ]
        return OrganizerResponse(
            id=user.id,
            name=user.name,
            role=user.role,
            events_count=len(published),
            followers_count=len(subscriptions.list_by_organizer(user.id)),
        )
    return UserPublicResponse.model_validate(user)


@router.get("/{user_id}/events", response_model=list[EventResponse])
def organizer_events(
    user_id: UUID,
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> list[EventResponse]:
    return [
        event_to_response(event, bookings.count_active(event.id))
        for event in service.list_by_organizer(user_id)
    ]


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
