from dataclasses import replace
from datetime import UTC, datetime
from uuid import UUID

from app.models.event import Event
from app.models.notification import Notification, NotificationKind
from app.repositories.notification_repository import NotificationRepository
from app.repositories.subscription_repository import SubscriptionRepository
from app.services.errors import AccessDeniedError, NotFoundError


class NotificationService:
    """Уведомления пользователям: новые встречи подписок и отклики на свои встречи."""

    def __init__(
        self,
        subscriptions: SubscriptionRepository,
        notifications: NotificationRepository,
    ) -> None:
        self._subscriptions = subscriptions
        self._notifications = notifications

    def notify_published(self, event: Event, organizer_name: str) -> int:
        """Публикация рассылает уведомление подписчикам автора."""
        created = 0
        for subscription in self._subscriptions.list_by_organizer(event.organizer_id):
            if subscription.follower_id == event.organizer_id:
                continue
            self._notifications.add(
                Notification(
                    user_id=subscription.follower_id,
                    kind=NotificationKind.EVENT_PUBLISHED,
                    message=f"Новое мероприятие от {organizer_name}: {event.title}",
                    event_id=event.id,
                )
            )
            created += 1
        return created

    def notify_liked(self, event: Event, liker_id: UUID, liker_name: str) -> int:
        """Лайк на чужое мероприятие приходит его автору; свой лайк не уведомляет."""
        if liker_id == event.organizer_id:
            return 0
        self._notifications.add(
            Notification(
                user_id=event.organizer_id,
                kind=NotificationKind.EVENT_LIKED,
                message=f"Новый лайк: {liker_name} отметил(а) «{event.title}»",
                event_id=event.id,
            )
        )
        return 1

    def notify_booked(self, event: Event, attendee_id: UUID, attendee_name: str) -> int:
        """Бронь на чужое мероприятие приходит его автору; своя бронь не уведомляет."""
        if attendee_id == event.organizer_id:
            return 0
        self._notifications.add(
            Notification(
                user_id=event.organizer_id,
                kind=NotificationKind.EVENT_BOOKED,
                message=f"Новая бронь: {attendee_name} записался(лась) на «{event.title}»",
                event_id=event.id,
            )
        )
        return 1

    def list_for_user(self, user_id: UUID, *, limit: int = 50) -> list[Notification]:
        return self._notifications.list_by_user(user_id, limit=limit)

    def unread_count(self, user_id: UUID) -> int:
        return self._notifications.count_unread(user_id)

    def mark_read(self, user_id: UUID, notification_id: UUID) -> Notification:
        notification = self._get_own(user_id, notification_id)
        if notification.read_at is not None:
            return notification
        return self._notifications.save(replace(notification, read_at=datetime.now(UTC)))

    def delete(self, user_id: UUID, notification_id: UUID) -> None:
        """Удалить уведомление из списка может только его получатель."""
        self._get_own(user_id, notification_id)
        self._notifications.delete(notification_id)

    def _get_own(self, user_id: UUID, notification_id: UUID) -> Notification:
        notification = self._notifications.get(notification_id)
        if notification is None:
            raise NotFoundError("Notification not found")
        if notification.user_id != user_id:
            raise AccessDeniedError("Notification belongs to another user")
        return notification
