from typing import Protocol
from uuid import UUID

from app.models.subscription import Subscription


class SubscriptionRepository(Protocol):
    def add(self, subscription: Subscription) -> Subscription: ...

    def get(self, follower_id: UUID, organizer_id: UUID) -> Subscription | None: ...

    def remove(self, follower_id: UUID, organizer_id: UUID) -> None: ...

    def list_by_follower(self, follower_id: UUID) -> list[Subscription]: ...

    def list_by_organizer(self, organizer_id: UUID) -> list[Subscription]: ...


class InMemorySubscriptionRepository:
    """Подписка уникальна по паре (подписчик, организатор)."""

    def __init__(self) -> None:
        self._subscriptions: dict[tuple[UUID, UUID], Subscription] = {}

    def add(self, subscription: Subscription) -> Subscription:
        self._subscriptions[(subscription.follower_id, subscription.organizer_id)] = subscription
        return subscription

    def get(self, follower_id: UUID, organizer_id: UUID) -> Subscription | None:
        return self._subscriptions.get((follower_id, organizer_id))

    def remove(self, follower_id: UUID, organizer_id: UUID) -> None:
        self._subscriptions.pop((follower_id, organizer_id), None)

    def list_by_follower(self, follower_id: UUID) -> list[Subscription]:
        return [
            subscription
            for subscription in self._subscriptions.values()
            if subscription.follower_id == follower_id
        ]

    def list_by_organizer(self, organizer_id: UUID) -> list[Subscription]:
        return [
            subscription
            for subscription in self._subscriptions.values()
            if subscription.organizer_id == organizer_id
        ]
