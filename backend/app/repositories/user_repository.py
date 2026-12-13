from typing import Protocol
from uuid import UUID

from app.models.user import User


class UserRepository(Protocol):
    def add(self, user: User) -> User: ...

    def save(self, user: User) -> User: ...

    def get(self, user_id: UUID) -> User | None: ...

    def get_by_email(self, email: str) -> User | None: ...

    def list(self) -> list[User]: ...


class InMemoryUserRepository:
    """Пользователи хранятся по идентификатору, e-mail индексируется отдельно."""

    def __init__(self) -> None:
        self._users: dict[UUID, User] = {}
        self._by_email: dict[str, UUID] = {}

    def add(self, user: User) -> User:
        if user.email in self._by_email:
            raise ValueError(f"User with email {user.email} already exists")
        self._users[user.id] = user
        self._by_email[user.email] = user.id
        return user

    def save(self, user: User) -> User:
        if user.id not in self._users:
            raise KeyError(user.id)
        self._users[user.id] = user
        self._by_email[user.email] = user.id
        return user

    def get(self, user_id: UUID) -> User | None:
        return self._users.get(user_id)

    def get_by_email(self, email: str) -> User | None:
        user_id = self._by_email.get(email)
        return self._users.get(user_id) if user_id else None

    def list(self) -> list[User]:
        return list(self._users.values())
