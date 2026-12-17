from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4


class NotificationKind(StrEnum):
    EVENT_PUBLISHED = "event_published"
    EVENT_LIKED = "event_liked"
    EVENT_BOOKED = "event_booked"


@dataclass
class Notification:
    """Уведомление пользователю; read_at заполняется при прочтении."""

    user_id: UUID
    kind: NotificationKind
    message: str
    event_id: UUID | None = None
    id: UUID = field(default_factory=uuid4)
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    read_at: datetime | None = None
