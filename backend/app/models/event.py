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
    """Доменная сущность мероприятия.

    Это не HTTP-схема и не строка базы данных: объект не знает о FastAPI,
    Pydantic и SQL. Цена указана в целых рублях, 0 — бесплатный вход.
    """

    organizer_id: str
    title: str
    starts_at: datetime
    capacity: int
    description: str = ""
    event_type: str = "other"
    duration_minutes: int = 60
    price: int = 0
    id: UUID = field(default_factory=uuid4)
    status: EventStatus = EventStatus.DRAFT
    participant_ids: list[str] = field(default_factory=list)
