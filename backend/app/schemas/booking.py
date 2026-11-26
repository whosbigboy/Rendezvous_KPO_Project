from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.models.booking import BookingStatus
from app.schemas.event import EventResponse


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_id: UUID
    user_id: UUID
    status: BookingStatus
    created_at: datetime


class MyBookingResponse(BaseModel):
    """Бронь вместе с карточкой мероприятия для личного кабинета."""

    booking: BookingResponse
    event: EventResponse
