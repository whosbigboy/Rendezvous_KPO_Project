from app.core.security import hash_password, verify_password
from app.models.user import User, UserRole
from app.repositories.user_repository import UserRepository
from app.services.errors import ConflictError, UnauthorizedError


class AuthService:
    """Регистрация и вход: пароль хранится только в виде PBKDF2-хэша."""

    def __init__(self, users: UserRepository) -> None:
        self._users = users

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
