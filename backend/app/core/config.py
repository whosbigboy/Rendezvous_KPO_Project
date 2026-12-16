"""Настройки приложения.

Секрет и время жизни токена читаются из переменных окружения, поэтому
в тестах и CI можно подставить свои значения без правки кода.
"""

import os
from dataclasses import dataclass

DEFAULT_SECRET_KEY = "dev-secret-change-me-before-prod"


@dataclass(frozen=True)
class Settings:
    secret_key: str = os.getenv("SECRET_KEY", DEFAULT_SECRET_KEY)
    environment: str = os.getenv("ENVIRONMENT", "development")
    access_token_ttl_minutes: int = int(os.getenv("ACCESS_TOKEN_TTL_MINUTES", "60"))
    token_issuer: str = "rendezvous"
    api_version: str = "1.1.0"
    # Пустое значение — режим без базы (юнит-тесты и одиночный контейнер).
    database_url: str = os.getenv("DATABASE_URL", "")
    # Dev-сервер Vite работает на другом порту, поэтому нужен CORS.
    cors_origins: str = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

    def __post_init__(self) -> None:
        # В production контейнер обязан получить собственный секрет: иначе
        # токен можно подписать, зная значение по умолчанию из репозитория.
        if self.environment == "production" and self.secret_key == DEFAULT_SECRET_KEY:
            raise RuntimeError("SECRET_KEY must be set to a unique value in production")


settings = Settings()
