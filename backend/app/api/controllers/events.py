from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.models.event import Event
from app.repositories.event_repository import InMemoryEventRepository
from app.schemas.event import CreateEventRequest, EventResponse, RegistrationRequest
from app.services.event_service import EventNotFoundError, EventRuleError, EventService

router = APIRouter(prefix="/events", tags=["events"])
repository = InMemoryEventRepository()


def get_event_service() -> EventService:
    return EventService(repository)


def handle_domain_error(error: Exception) -> HTTPException:
    if isinstance(error, EventNotFoundError):
        return HTTPException(status_code=404, detail=str(error))
    return HTTPException(status_code=409, detail=str(error))


@router.post("", response_model=EventResponse, status_code=status.HTTP_201_CREATED)
def create_event(
    data: CreateEventRequest,
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.create(data)
    except EventRuleError as error:
        raise handle_domain_error(error) from error


@router.get("", response_model=list[EventResponse])
def list_events(service: Annotated[EventService, Depends(get_event_service)]) -> list[Event]:
    return service.list_published()


@router.post("/{event_id}/publish", response_model=EventResponse)
def publish_event(
    event_id: UUID,
    organizer_id: Annotated[str, Header(...)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.publish(event_id, organizer_id)
    except (EventNotFoundError, EventRuleError) as error:
        raise handle_domain_error(error) from error


@router.post("/{event_id}/registrations", response_model=EventResponse)
def register_user(
    event_id: UUID,
    data: RegistrationRequest,
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    try:
        return service.register(event_id, data.user_id)
    except (EventNotFoundError, EventRuleError) as error:
        raise handle_domain_error(error) from error
