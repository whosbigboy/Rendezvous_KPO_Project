from app.models.event import Event
from app.schemas.event import EventResponse


def event_to_response(
    event: Event,
    booked_count: int,
    like_count: int = 0,
    liked_by_me: bool = False,
) -> EventResponse:
    """Собирает ответ с занятыми местами и лайками, не отдавая список броней."""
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
        like_count=like_count,
        liked_by_me=liked_by_me,
    )
