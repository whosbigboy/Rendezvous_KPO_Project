from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID

from app.models.event import Event
from app.models.notification import Notification, NotificationKind
from app.repositories.notification_repository import NotificationRepository
from app.repositories.subscription_repository import SubscriptionRepository
from app.services.errors import AccessDeniedError, NotFoundError


class NotificationService:
    """Уведомления подписчикам организатора о новых мероприятиях."""

    def __init__(
        self,
        subscriptions: SubscriptionRepository,
        notifications: NotificationRepository,
    ) -> None:
        self._subscriptions = subscriptions
        self._notifications = notifications

    def notify_published(self, event: Event) -> int:
        """Публикация рассылает уведомление всем подписчикам организатора."""
        created = 0
        for subscription in self._subscriptions.list_by_organizer(event.organizer_id):
            if subscription.follower_id == event.organizer_id:
                continue
            self._notifications.add(
                Notification(
                    user_id=subscription.follower_id,
                    kind=NotificationKind.EVENT_PUBLISHED,
                    message=f"Новое мероприятие: {event.title}",
                    event_id=event.id,
                )
            )
            created += 1
        return created

    def list_for_user(self, user_id: UUID, *, limit: int = 50) -> list[Notification]:
        return self._notifications.list_by_user(user_id, limit=limit)

    def unread_count(self, user_id: UUID) -> int:
        return self._notifications.count_unread(user_id)

    def mark_read(self, user_id: UUID, notification_id: UUID) -> Notification:
        notification = self._notifications.get(notification_id)
        if notification is None:
            raise NotFoundError("Notification not found")
        if notification.user_id != user_id:
            raise AccessDeniedError("Notification belongs to another user")
        if notification.read_at is not None:
            return notification
        return self._notifications.save(replace(notification, read_at=datetime.now(UTC)))
