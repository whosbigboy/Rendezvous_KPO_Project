from dataclasses import dataclass, field
from datetime import datetime
from enum import StrEnum
from uuid import UUID, uuid4


class EventStatus(StrEnum):
    DRAFT = "draft"
    PUBLISHED = "published"
    CANCELLED = "cancelled"


@dataclass
class Event:
    organizer_id: str
    title: str
    starts_at: datetime
    capacity: int
    description: str = ""
    id: UUID = field(default_factory=uuid4)
    status: EventStatus = EventStatus.DRAFT
    participant_ids: list[str] = field(default_factory=list)
