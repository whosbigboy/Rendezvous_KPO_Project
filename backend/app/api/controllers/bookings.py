from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import (
    get_booking_service,
    get_current_user,
    get_event_repository,
    get_notification_service,
    get_user_repository,
)
from app.api.pagination import Page, paginate
from app.models.user import User
from app.repositories.event_repository import EventRepository
from app.repositories.user_repository import UserRepository
from app.schemas.booking import BookingResponse
from app.schemas.user import UserPublicResponse
from app.services.booking_service import BookingService
from app.services.notification_service import NotificationService

router = APIRouter(prefix="/events", tags=["bookings"])


@router.post(
    "/{event_id}/bookings",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
)
def book(
    event_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
    events: Annotated[EventRepository, Depends(get_event_repository)],
    notifications: Annotated[NotificationService, Depends(get_notification_service)],
) -> BookingResponse:
    booking = service.book(event_id, user.id)
    event = events.get(event_id)
    if event is not None:
        notifications.notify_booked(event, user.id, user.name)
    return BookingResponse.model_validate(booking)


@router.delete("/{event_id}/bookings/me", status_code=status.HTTP_204_NO_CONTENT)
def cancel_my_booking(
    event_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
) -> None:
    service.cancel(event_id, user.id)


@router.get("/{event_id}/participants", response_model=Page[UserPublicResponse])
def list_participants(
    event_id: UUID,
    organizer: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
    users: Annotated[UserRepository, Depends(get_user_repository)],
    limit: Annotated[int, Query(ge=1, le=100, description="Размер страницы")] = 10,
    offset: Annotated[int, Query(ge=0, description="Смещение от начала списка")] = 0,
) -> Page[UserPublicResponse]:
    bookings = service.list_for_event(event_id, organizer.id)
    participants = []
    for booking in bookings:
        user = users.get(booking.user_id)
        if user is not None:
            participants.append(UserPublicResponse.model_validate(user))
    return paginate(participants, limit, offset)
