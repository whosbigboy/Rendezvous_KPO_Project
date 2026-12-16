from datetime import datetime

from app.core.security import hash_password, verify_password
from app.models.user import User, UserRole
from app.repositories.revoked_token_repository import (
    InMemoryRevokedTokenRepository,
    RevokedTokenRepository,
)
from app.repositories.user_repository import UserRepository
from app.services.errors import ConflictError, UnauthorizedError


class AuthService:
    """Регистрация, вход и выход: пароль хранится только в виде PBKDF2-хэша."""

    def __init__(
        self,
        users: UserRepository,
        revoked: RevokedTokenRepository | None = None,
    ) -> None:
        self._users = users
        self._revoked = revoked if revoked is not None else InMemoryRevokedTokenRepository()

    def register(self, email: str, name: str, password: str, role: UserRole) -> User:
        normalized = email.strip().lower()
        if self._users.get_by_email(normalized) is not None:
            raise ConflictError("Email is already registered")
        user = User(
            email=normalized,
            name=name.strip(),
            password_hash=hash_password(password),
            role=role,
        )
        return self._users.add(user)

    def authenticate(self, email: str, password: str) -> User:
        user = self._users.get_by_email(email.strip().lower())
        if user is None or not verify_password(password, user.password_hash):
            raise UnauthorizedError("Invalid email or password")
        return user

    def revoke(self, jti: str, expires_at: datetime) -> None:
        """Выход: jti попадает в список отозванных и больше не принимается."""
        self._revoked.add(jti, expires_at)

    def is_revoked(self, jti: str) -> bool:
        return self._revoked.is_revoked(jti)
