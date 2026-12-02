from uuid import UUID

from app.models.subscription import Subscription
from app.models.user import User, UserRole
from app.repositories.subscription_repository import SubscriptionRepository
from app.repositories.user_repository import UserRepository
from app.services.errors import ConflictError, NotFoundError


class SubscriptionService:
    """Подписка на организатора: уникальность пары и запрет подписки на себя."""

    def __init__(self, users: UserRepository, subscriptions: SubscriptionRepository) -> None:
        self._users = users
        self._subscriptions = subscriptions

    def subscribe(self, follower_id: UUID, organizer_id: UUID) -> Subscription:
        if follower_id == organizer_id:
            raise ConflictError("You cannot subscribe to yourself")
        organizer = self._users.get(organizer_id)
        if organizer is None:
            raise NotFoundError("Organizer not found")
        if organizer.role is not UserRole.ORGANIZER:
            raise ConflictError("User is not an organizer")

        existing = self._subscriptions.get(follower_id, organizer_id)
        if existing is not None:
            return existing
        return self._subscriptions.add(
            Subscription(follower_id=follower_id, organizer_id=organizer_id)
        )

    def unsubscribe(self, follower_id: UUID, organizer_id: UUID) -> None:
        self._subscriptions.remove(follower_id, organizer_id)

    def list_for_follower(self, follower_id: UUID) -> list[tuple[Subscription, User]]:
        result: list[tuple[Subscription, User]] = []
        for subscription in self._subscriptions.list_by_follower(follower_id):
            organizer = self._users.get(subscription.organizer_id)
            if organizer is not None:
                result.append((subscription, organizer))
        return result

    def followers(self, organizer_id: UUID) -> list[User]:
        followers: list[User] = []
        for subscription in self._subscriptions.list_by_organizer(organizer_id):
            user = self._users.get(subscription.follower_id)
            if user is not None:
                followers.append(user)
        return followers
