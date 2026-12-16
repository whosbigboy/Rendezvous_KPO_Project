from datetime import UTC, datetime
from typing import Protocol


class RevokedTokenRepository(Protocol):
    """Список отозванных токенов: jti живёт до истечения срока действия токена."""

    def add(self, jti: str, expires_at: datetime) -> None: ...

    def is_revoked(self, jti: str) -> bool: ...


class InMemoryRevokedTokenRepository:
    def __init__(self) -> None:
        self._revoked: dict[str, datetime] = {}

    def add(self, jti: str, expires_at: datetime) -> None:
        now = datetime.now(UTC)
        self._purge(now)
        if expires_at > now:
            self._revoked[jti] = expires_at

    def is_revoked(self, jti: str) -> bool:
        return jti in self._revoked

    def _purge(self, now: datetime) -> None:
        """Просроченные записи больше не нужны: такой токен и так не пройдёт проверку."""
        self._revoked = {key: exp for key, exp in self._revoked.items() if exp > now}
