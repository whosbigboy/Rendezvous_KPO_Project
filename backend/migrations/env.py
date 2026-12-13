"""Настройка Alembic.

URL берётся из окружения: `DATABASE_URL` для приложения или
`ALEMBIC_DATABASE_URL` для тестов и CI. Драйвер asyncpg заменяется на
синхронный psycopg — миграции выполняются в одном соединении.
"""

import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

import app.db.tables  # noqa: F401  # регистрирует таблицы в metadata
from app.core.config import settings
from app.db.base import Base

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _database_url() -> str:
    url = os.getenv("ALEMBIC_DATABASE_URL") or settings.database_url
    if not url:
        raise RuntimeError(
            "Set DATABASE_URL or ALEMBIC_DATABASE_URL before running migrations"
        )
    return url.replace("+asyncpg", "+psycopg")


def run_migrations_offline() -> None:
    context.configure(
        url=_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        compare_type=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = create_engine(_database_url(), poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )
        with context.begin_transaction():
            context.run_migrations()
    connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
