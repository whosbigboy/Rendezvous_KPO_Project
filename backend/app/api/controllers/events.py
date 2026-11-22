from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status

from app.api.dependencies import get_event_service
from app.models.event import Event
from app.schemas.event import (
    CreateEventRequest,
    EventResponse,
    RegistrationRequest,
    UpdateEventRequest,
)
from app.services.event_service import EventDomainError, EventNotFoundError, EventService

router = APIRouter(prefix="/events", tags=["events"])


def handle_domain_error(error: EventDomainError) -> HTTPException:
    code = (
        status.HTTP_404_NOT_FOUND
        if isinstance(error, EventNotFoundError)
        else status.HTTP_409_CONFLICT
    )
    return HTTPException(status_code=code, detail=str(error))


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    data: CreateEventRequest,
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.create(data)
    except EventDomainError as error:
        raise handle_domain_error(error) from error


@router.get("", response_model=list[EventResponse])
def list_events(
    service: Annotated[EventService, Depends(get_event_service)],
    event_type: Annotated[str | None, Query(description="Тип мероприятия")] = None,
    starts_after: Annotated[datetime | None, Query(description="Начало окна поиска")] = None,
    starts_before: Annotated[datetime | None, Query(description="Конец окна поиска")] = None,
    q: Annotated[str | None, Query(description="Поиск по названию и описанию")] = None,
) -> list[Event]:
    return service.search(
        event_type=event_type,
        starts_after=starts_after,
        starts_before=starts_before,
        query=q,
    )


@router.get("/{event_id}", response_model=EventResponse)
def get_event(
    event_id: UUID,
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.get(event_id)
    except EventDomainError as error:
        raise handle_domain_error(error) from error


@router.patch("/{event_id}", response_model=EventResponse)
def update_event(
    event_id: UUID,
    data: UpdateEventRequest,
    organizer_id: Annotated[str, Header(alias="Organizer-Id")],
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.update(event_id, organizer_id, data)
    except EventDomainError as error:
        raise handle_domain_error(error) from error


@router.post("/{event_id}/publish", response_model=EventResponse)
def publish_event(
    event_id: UUID,
    organizer_id: Annotated[str, Header(alias="Organizer-Id")],
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.publish(event_id, organizer_id)
    except EventDomainError as error:
        raise handle_domain_error(error) from error


@router.post("/{event_id}/cancel", response_model=EventResponse)
def cancel_event(
    event_id: UUID,
    organizer_id: Annotated[str, Header(alias="Organizer-Id")],
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.cancel(event_id, organizer_id)
    except EventDomainError as error:
        raise handle_domain_error(error) from error


@router.post("/{event_id}/registrations", response_model=EventResponse)
def register_user(
    event_id: UUID,
    data: RegistrationRequest,
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.register(event_id, data.user_id)
    except EventDomainError as error:
        raise handle_domain_error(error) from error
