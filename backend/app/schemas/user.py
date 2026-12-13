from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.user import UserRole


class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    name: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=8, max_length=128)
    role: UserRole = UserRole.USER


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class UpdateProfileRequest(BaseModel):
    """Частичная правка профиля: имя и роль, остальное меняется отдельно."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    role: UserRole | None = None


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    name: str
    role: UserRole
    created_at: datetime


class UserPublicResponse(BaseModel):
    """Профиль без e-mail: его видят другие пользователи и участники."""

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    role: UserRole


class OrganizerResponse(UserPublicResponse):
    """Карточка организатора для афиши: сколько встреч и подписчиков."""

    events_count: int = 0
    followers_count: int = 0


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
