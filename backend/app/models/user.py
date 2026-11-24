from dataclasses import dataclass, field
from datetime import UTC, datetime
from enum import StrEnum
from uuid import UUID, uuid4


class UserRole(StrEnum):
    USER = "user"
    ORGANIZER = "organizer"


@dataclass
class User:
    email: str
    name: str
    password_hash: str
    role: UserRole = UserRole.USER
    id: UUID = field(default_factory=uuid4)
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
