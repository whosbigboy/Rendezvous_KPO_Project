from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import (
    get_booking_repository,
    get_current_user,
    get_event_repository,
    get_event_service,
    get_like_service,
    get_notification_service,
    get_optional_user,
    get_subscription_repository,
)
from app.api.pagination import Page, paginate
from app.api.presenters import event_to_response
from app.models.event import Event
from app.models.user import User
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.repositories.subscription_repository import SubscriptionRepository
from app.schemas.event import (
    CreateEventRequest,
    EventResponse,
    UpdateEventRequest,
)
from app.schemas.like import LikeStateResponse
from app.services.errors import UnauthorizedError
from app.services.event_service import EventService
from app.services.like_service import LikeService
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/events", tags=["events"])

CurrentUser = Annotated[User | None, Depends(get_optional_user)]


def _response(
    event: Event,
    bookings: BookingRepository,
    likes: LikeService,
    viewer: User | None,
) -> EventResponse:
    like_count, liked_by_me = likes.state(event.id, viewer.id if viewer else None)
    return event_to_response(
        event,
        bookings.count_active(event.id),
        like_count=like_count,
        liked_by_me=liked_by_me,
    )


@router.get("", response_model=Page[EventResponse])
def list_events(
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
    subscriptions: Annotated[SubscriptionRepository, Depends(get_subscription_repository)],
    viewer: CurrentUser,
    event_type: Annotated[str | None, Query(description="Тип мероприятия")] = None,
    starts_after: Annotated[datetime | None, Query(description="Начало окна поиска")] = None,
    starts_before: Annotated[datetime | None, Query(description="Конец окна поиска")] = None,
    q: Annotated[str | None, Query(description="Поиск по названию и описанию")] = None,
    subscribed: Annotated[
        bool, Query(description="Только встречи авторов, на которых я подписан")
    ] = False,
    limit: Annotated[int, Query(ge=1, le=100, description="Размер страницы")] = 9,
    offset: Annotated[int, Query(ge=0, description="Смещение от начала списка")] = 0,
) -> Page[EventResponse]:
    events = service.search(
        event_type=event_type,
        starts_after=starts_after,
        starts_before=starts_before,
        query=q,
    )
    if subscribed:
        if viewer is None:
            raise UnauthorizedError("Authentication required")
        followed = {item.organizer_id for item in subscriptions.list_by_follower(viewer.id)}
        events = [event for event in events if event.organizer_id in followed]
    items = [_response(event, bookings, likes, viewer) for event in events]
    return paginate(items, limit, offset)


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: UUID,
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
    viewer: CurrentUser,
) -> EventResponse:
    event = service.get(event_id)
    return _response(event, bookings, likes, viewer)


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    data: CreateEventRequest,
    organizer: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    event = service.create(organizer, data)
    return event_to_response(event, 0)


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: UUID,
    data: UpdateEventRequest,
    actor: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
) -> EventResponse:
    event = service.update(event_id, actor, data)
    return _response(event, bookings, likes, actor)


@router.post("/{event_id}/publish", response_model=EventResponse)
def publish_event(
    event_id: UUID,
    actor: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
    notifications: Annotated[NotificationService, Depends(get_notification_service)],
) -> EventResponse:
    event = service.publish(event_id, actor)
    notifications.notify_published(event, actor.name)
    return _response(event, bookings, likes, actor)


@router.post("/{event_id}/cancel", response_model=EventResponse)
def cancel_event(
    event_id: UUID,
    actor: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    likes: Annotated[LikeService, Depends(get_like_service)],
) -> EventResponse:
    event = service.cancel(event_id, actor)
    return _response(event, bookings, likes, actor)


@router.put("/{event_id}/like", response_model=LikeStateResponse)
def like_event(
    event_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    likes: Annotated[LikeService, Depends(get_like_service)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
    notifications: Annotated[NotificationService, Depends(get_notification_service)],
) -> LikeStateResponse:
    """Идемпотентно: повторный запрос не создаёт второй лайк и второе уведомление."""
    already_liked = likes.state(event_id, user.id)[1]
    count, liked = likes.like(event_id, user.id)
    if not already_liked:
        event = events.get(event_id)
        if event is not None:
            notifications.notify_liked(event, user.id, user.name)
    return LikeStateResponse(liked=liked, like_count=count)


@router.delete("/{event_id}/like", response_model=LikeStateResponse)
def unlike_event(
    event_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    likes: Annotated[LikeService, Depends(get_like_service)],
) -> LikeStateResponse:
    count, liked = likes.unlike(event_id, user.id)
    return LikeStateResponse(liked=liked, like_count=count)
