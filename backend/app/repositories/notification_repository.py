from typing import Protocol
from uuid import UUID

from app.models.notification import Notification


class NotificationRepository(Protocol):
    def add(self, notification: Notification) -> Notification: ...

    def get(self, notification_id: UUID) -> Notification | None: ...

    def save(self, notification: Notification) -> Notification: ...

    def delete(self, notification_id: UUID) -> None: ...

    def list_by_user(self, user_id: UUID, *, limit: int = 50) -> list[Notification]: ...

    def count_unread(self, user_id: UUID) -> int: ...


class InMemoryNotificationRepository:
    """Новые уведомления сверху: список отсортирован по времени создания."""

    def __init__(self) -> None:
        self._notifications: dict[UUID, Notification] = {}

    def add(self, notification: Notification) -> Notification:
        self._notifications[notification.id] = notification
        return notification

    def get(self, notification_id: UUID) -> Notification | None:
        return self._notifications.get(notification_id)

    def save(self, notification: Notification) -> Notification:
        if notification.id not in self._notifications:
            raise KeyError(notification.id)
        self._notifications[notification.id] = notification
        return notification

    def delete(self, notification_id: UUID) -> None:
        self._notifications.pop(notification_id, None)

    def list_by_user(self, user_id: UUID, *, limit: int = 50) -> list[Notification]:
        items = [item for item in self._notifications.values() if item.user_id == user_id]
        return sorted(items, key=lambda item: item.created_at, reverse=True)[:limit]

    def count_unread(self, user_id: UUID) -> int:
        return sum(
            1
            for item in self._notifications.values()
            if item.user_id == user_id and item.read_at is None
        )
