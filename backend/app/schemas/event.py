from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.event import EventStatus


class CreateEventRequest(BaseModel):
    organizer_id: str = Field(min_length=1)
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=5000)
    starts_at: datetime
    capacity: int = Field(gt=0, le=100_000)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    organizer_id: str
    title: str
    description: str
    starts_at: datetime
    capacity: int
    status: EventStatus
    participant_ids: list[str]


class RegistrationRequest(BaseModel):
    user_id: str = Field(min_length=1)
