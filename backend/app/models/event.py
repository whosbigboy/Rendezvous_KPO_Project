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

    Объект не знает о FastAPI, Pydantic и SQL. Цена указана в целых рублях,
    0 — бесплатный вход. Организатор — идентификатор пользователя, а число
    занятых мест считается по активным броням, а не хранится в событии.
    """

    organizer_id: UUID
    title: str
    starts_at: datetime
    capacity: int
    description: str = ""
    event_type: str = "other"
    duration_minutes: int = 60
    price: int = 0
    id: UUID = field(default_factory=uuid4)
    status: EventStatus = EventStatus.DRAFT
    created_at: datetime = field(default_factory=datetime.now)
