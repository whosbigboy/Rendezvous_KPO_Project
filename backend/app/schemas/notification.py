from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from app.models.notification import NotificationKind


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    kind: NotificationKind
    message: str
    event_id: UUID | None
    created_at: datetime
    read_at: datetime | None


class UnreadCountResponse(BaseModel):
    unread: int
