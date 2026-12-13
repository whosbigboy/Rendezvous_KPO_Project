"""Карточки организаторов для афиши: счётчики встреч и подписчиков."""

from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, create_event, publish, register


def test_organizers_list_counts_published_events(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    published = create_event(client, bearer(organizer), title="Видимое")
    publish(client, published["id"], bearer(organizer))
    create_event(client, bearer(organizer), title="Черновик")
    client.put(f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor))

    cards = client.get("/api/users/organizers").json()

    assert len(cards) == 1
    assert cards[0]["name"] == organizer["user"]["name"]
    assert cards[0]["events_count"] == 1
    assert cards[0]["followers_count"] == 1
    assert cards[0]["role"] == "organizer"


def test_visitors_are_not_listed_as_organizers(client: TestClient) -> None:
    register(client, email=VISITOR_EMAIL, role="user")

    assert client.get("/api/users/organizers").json() == []


def test_organizers_sorted_by_followers(client: TestClient) -> None:
    popular = register(client, email="popular@example.com", role="organizer")
    quiet = register(client, email="quiet@example.com", role="organizer")
    fan1 = register(client, email="fan1@example.com", role="user")
    fan2 = register(client, email="fan2@example.com", role="user")
    for fan in (fan1, fan2):
        client.put(f"/api/users/{quiet['user']['id']}/subscription", headers=bearer(fan))

    names = [card["name"] for card in client.get("/api/users/organizers").json()]

    assert names[0] == quiet["user"]["name"]
    assert popular["user"]["name"] in names


def test_public_profile_has_counts_for_organizer(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    published = create_event(client, bearer(organizer))
    publish(client, published["id"], bearer(organizer))
    client.put(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor)
    )

    profile = client.get(f"/api/users/{organizer['user']['id']}").json()

    assert profile["events_count"] == 1
    assert profile["followers_count"] == 1
