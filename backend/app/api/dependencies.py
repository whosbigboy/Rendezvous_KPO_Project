"""Сборка зависимостей FastAPI.

Репозиторий создаётся один раз на процесс приложения, а не в модуле
контроллера. Благодаря этому тесты подменяют его через
``app.dependency_overrides`` и не зависят от порядка выполнения.
"""

from typing import Annotated

from fastapi import Depends

from app.repositories.event_repository import EventRepository, InMemoryEventRepository
from app.services.event_service import EventService

_repository: EventRepository = InMemoryEventRepository()


def get_event_repository() -> EventRepository:
    return _repository


def get_event_service(
    repository: Annotated[EventRepository, Depends(get_event_repository)],
) -> EventService:
    return EventService(repository)
