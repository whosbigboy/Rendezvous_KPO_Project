from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.event import EventStatus


class CreateEventRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)
    event_type: str = Field(default="other", min_length=1, max_length=50)
    starts_at: datetime
    duration_minutes: int = Field(default=60, ge=15, le=1440)
    capacity: int = Field(gt=0, le=100_000)
    price: int = Field(default=0, ge=0, le=1_000_000)


class UpdateEventRequest(BaseModel):
    """Частичное обновление: отсутствующие поля остаются без изменений."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    event_type: str | None = Field(default=None, min_length=1, max_length=50)
    starts_at: datetime | None = None
    duration_minutes: int | None = Field(default=None, ge=15, le=1440)
    capacity: int | None = Field(default=None, gt=0, le=100_000)
    price: int | None = Field(default=None, ge=0, le=1_000_000)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organizer_id: UUID
    title: str
    description: str
    event_type: str
    starts_at: datetime
    duration_minutes: int
    capacity: int
    price: int
    status: EventStatus
    booked_count: int = 0
    available_seats: int = 0
    like_count: int = 0
    liked_by_me: bool = False


class EventCountsResponse(BaseModel):
    """Сколько встреч у автора в каждом статусе (для счётчиков профиля)."""

    draft: int = 0
    published: int = 0
    cancelled: int = 0
