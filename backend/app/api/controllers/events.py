from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import get_booking_repository, get_event_service, require_organizer
from app.api.presenters import event_to_response
from app.models.user import User
from app.repositories.booking_repository import BookingRepository
from app.schemas.event import (
    CreateEventRequest,
    EventResponse,
    UpdateEventRequest,
)
from app.services.event_service import EventService

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventResponse])
def list_events(
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
    event_type: Annotated[str | None, Query(description="Тип мероприятия")] = None,
    starts_after: Annotated[datetime | None, Query(description="Начало окна поиска")] = None,
    starts_before: Annotated[datetime | None, Query(description="Конец окна поиска")] = None,
    q: Annotated[str | None, Query(description="Поиск по названию и описанию")] = None,
) -> list[EventResponse]:
    events = service.search(
        event_type=event_type,
        starts_after=starts_after,
        starts_before=starts_before,
        query=q,
    )
    return [event_to_response(event, bookings.count_active(event.id)) for event in events]


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: UUID,
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> EventResponse:
    event = service.get(event_id)
    return event_to_response(event, bookings.count_active(event.id))


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    data: CreateEventRequest,
    organizer: Annotated[User, Depends(require_organizer)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> EventResponse:
    event = service.create(organizer, data)
    return event_to_response(event, 0)


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: UUID,
    data: UpdateEventRequest,
    actor: Annotated[User, Depends(require_organizer)],
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> EventResponse:
    event = service.update(event_id, actor, data)
    return event_to_response(event, bookings.count_active(event.id))


@router.post("/{event_id}/publish", response_model=EventResponse)
def publish_event(
    event_id: UUID,
    actor: Annotated[User, Depends(require_organizer)],
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> EventResponse:
    event = service.publish(event_id, actor)
    return event_to_response(event, bookings.count_active(event.id))


@router.post("/{event_id}/cancel", response_model=EventResponse)
def cancel_event(
    event_id: UUID,
    actor: Annotated[User, Depends(require_organizer)],
    service: Annotated[EventService, Depends(get_event_service)],
    bookings: Annotated[BookingRepository, Depends(get_booking_repository)],
) -> EventResponse:
    event = service.cancel(event_id, actor)
    return event_to_response(event, bookings.count_active(event.id))
