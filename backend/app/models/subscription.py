from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import UUID


@dataclass(frozen=True)
class Subscription:
    follower_id: UUID
    organizer_id: UUID
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
