from typing import Protocol
from uuid import UUID

from app.models.like import Like


class LikeRepository(Protocol):
    def add(self, like: Like) -> Like: ...

    def remove(self, event_id: UUID, user_id: UUID) -> None: ...

    def get(self, event_id: UUID, user_id: UUID) -> Like | None: ...

    def count_by_event(self, event_id: UUID) -> int: ...

    def list_event_ids(self, user_id: UUID) -> list[UUID]: ...


class InMemoryLikeRepository:
    """Лайк уникален по паре (мероприятие, пользователь)."""

    def __init__(self) -> None:
        self._likes: dict[tuple[UUID, UUID], Like] = {}

    def add(self, like: Like) -> Like:
        self._likes[(like.event_id, like.user_id)] = like
        return like

    def remove(self, event_id: UUID, user_id: UUID) -> None:
        self._likes.pop((event_id, user_id), None)

    def get(self, event_id: UUID, user_id: UUID) -> Like | None:
        return self._likes.get((event_id, user_id))

    def count_by_event(self, event_id: UUID) -> int:
        return sum(1 for like in self._likes.values() if like.event_id == event_id)

    def list_event_ids(self, user_id: UUID) -> list[UUID]:
        return [like.event_id for like in self._likes.values() if like.user_id == user_id]
