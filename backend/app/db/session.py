"""Подключение к базе.

База включается переменной окружения `DATABASE_URL`. Если она не задана
(юнит-тесты, одиночный контейнер из job `docker`), приложение работает на
in-memory-репозиториях — это позволяет запускать API без PostgreSQL.
"""

from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings


class Database:
    """Ленивое создание движка: импорт модуля не требует доступной базы."""

    def __init__(self) -> None:
        self._engine: Engine | None = None
        self._factory: sessionmaker[Session] | None = None

    @property
    def enabled(self) -> bool:
        return bool(settings.database_url)

    @property
    def engine(self) -> Engine:
        if self._engine is None:
            if not settings.database_url:
                raise RuntimeError("DATABASE_URL is not configured")
            connect_args = (
                {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
            )
            self._engine = create_engine(
                settings.database_url,
                pool_pre_ping=True,
                connect_args=connect_args,
            )
        return self._engine

    @property
    def session_factory(self) -> sessionmaker[Session]:
        if self._factory is None:
            self._factory = sessionmaker(bind=self.engine, expire_on_commit=False)
        return self._factory

    def reset(self) -> None:
        """Сбрасывает кэш; нужен тестам, которые подменяют DATABASE_URL."""
        if self._engine is not None:
            self._engine.dispose()
        self._engine = None
        self._factory = None


database = Database()


@contextmanager
def session_scope() -> Iterator[Session]:
    session = database.session_factory()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()
