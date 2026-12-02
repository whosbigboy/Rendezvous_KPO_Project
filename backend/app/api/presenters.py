from app.models.event import Event
from app.schemas.event import EventResponse


def event_to_response(event: Event, booked_count: int) -> EventResponse:
    """Собирает ответ с занятыми местами, не отдавая список броней."""
    return EventResponse(
        id=event.id,
        organizer_id=event.organizer_id,
        title=event.title,
        description=event.description,
        event_type=event.event_type,
        starts_at=event.starts_at,
        duration_minutes=event.duration_minutes,
        capacity=event.capacity,
        price=event.price,
        status=event.status,
        booked_count=booked_count,
        available_seats=max(event.capacity - booked_count, 0),
    )
