from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_event_repository
from app.main import app
from app.repositories.event_repository import InMemoryEventRepository


@pytest.fixture
def repository() -> InMemoryEventRepository:
    """Свежее хранилище на каждый тест: тесты не зависят от порядка запуска."""
    return InMemoryEventRepository()


@pytest.fixture
def client(repository: InMemoryEventRepository) -> Iterator[TestClient]:
    app.dependency_overrides[get_event_repository] = lambda: repository
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
