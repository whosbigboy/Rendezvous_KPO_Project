"""Карточки организаторов для афиши: счётчики встреч и подписчиков."""

import pytest
from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, create_event, publish, register

pytestmark = pytest.mark.api


def test_organizers_list_counts_published_events(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL)
    published = create_event(client, bearer(organizer), title="Видимое")
    publish(client, published["id"], bearer(organizer))
    create_event(client, bearer(organizer), title="Черновик")
    client.put(f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor))

    cards = client.get("/api/users/organizers").json()["items"]

    assert len(cards) == 1
    assert cards[0]["name"] == organizer["user"]["name"]
    assert cards[0]["events_count"] == 1
    assert cards[0]["followers_count"] == 1
    assert "role" not in cards[0]


def test_visitors_are_not_listed_as_organizers(client: TestClient) -> None:
    register(client, email=VISITOR_EMAIL)

    assert client.get("/api/users/organizers").json()["items"] == []


def test_organizers_sorted_by_followers(client: TestClient) -> None:
    popular = register(client, email="popular@example.com", name="Популярный")
    quiet = register(client, email="quiet@example.com", name="Тихий")
    for author in (popular, quiet):
        event = create_event(client, bearer(author))
        publish(client, event["id"], bearer(author))
    fan1 = register(client, email="fan1@example.com")
    fan2 = register(client, email="fan2@example.com")
    for fan in (fan1, fan2):
        client.put(f"/api/users/{quiet['user']['id']}/subscription", headers=bearer(fan))

    names = [card["name"] for card in client.get("/api/users/organizers").json()["items"]]

    assert names[0] == quiet["user"]["name"]
    assert popular["user"]["name"] in names


def test_public_profile_has_counts_for_organizer(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL)
    published = create_event(client, bearer(organizer))
    publish(client, published["id"], bearer(organizer))
    client.put(f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(visitor))

    profile = client.get(f"/api/users/{organizer['user']['id']}").json()

    assert profile["events_count"] == 1
    assert profile["followers_count"] == 1


def test_organizers_search_by_name(client: TestClient) -> None:
    anna = register(client, email="anna@example.com", name="Анна Книжная")
    boris = register(client, email="boris@example.com", name="Борис Звук")
    for author in (anna, boris):
        event = create_event(client, bearer(author))
        publish(client, event["id"], bearer(author))

    cards = client.get("/api/users/organizers?q=анна").json()["items"]

    assert [card["name"] for card in cards] == ["Анна Книжная"]


def test_subscribed_scope_returns_only_followed_authors(client: TestClient) -> None:
    anna = register(client, email="anna@example.com", name="Анна")
    boris = register(client, email="boris@example.com", name="Борис")
    fan = register(client, email="fan@example.com", name="Фанат")
    for author in (anna, boris):
        event = create_event(client, bearer(author))
        publish(client, event["id"], bearer(author))
    client.put(f"/api/users/{anna['user']['id']}/subscription", headers=bearer(fan))

    followed = client.get("/api/users/organizers?subscribed=true", headers=bearer(fan)).json()[
        "items"
    ]
    empty = client.get("/api/users/organizers?subscribed=true", headers=bearer(boris)).json()[
        "items"
    ]
    guest = client.get("/api/users/organizers?subscribed=true")

    assert [card["id"] for card in followed] == [anna["user"]["id"]]
    assert empty == []
    assert guest.status_code == 401


def _author(client: TestClient, email: str, name: str, events_count: int) -> dict:
    author = register(client, email=email, name=name)
    for index in range(events_count):
        event = create_event(client, bearer(author), title=f"{name} #{index}", capacity=5)
        publish(client, event["id"], bearer(author))
    return author


def test_organizers_sort_modes(client: TestClient) -> None:
    anna = _author(client, "anna@example.com", "Анна", events_count=3)
    boris = _author(client, "boris@example.com", "Борис", events_count=1)
    _author(client, "vera@example.com", "Вера", events_count=2)
    for email, author in (
        ("fan1@example.com", boris),
        ("fan2@example.com", boris),
        ("fan3@example.com", anna),
    ):
        fan = register(client, email=email)
        client.put(f"/api/users/{author['user']['id']}/subscription", headers=bearer(fan))

    def names(query: str = "") -> list[str]:
        cards = client.get(f"/api/users/organizers{query}").json()["items"]
        return [card["name"] for card in cards]

    assert names() == ["Борис", "Анна", "Вера"]
    assert names("?sort=events") == ["Анна", "Вера", "Борис"]
    assert names("?sort=name_asc") == ["Анна", "Борис", "Вера"]
    assert names("?sort=name_desc") == ["Вера", "Борис", "Анна"]
    assert client.get("/api/users/organizers?sort=unknown").status_code == 422


def test_exclude_subscribed_skips_followed_authors(client: TestClient) -> None:
    anna = _author(client, "anna@example.com", "Анна", events_count=1)
    boris = _author(client, "boris@example.com", "Борис", events_count=1)
    vera = _author(client, "vera@example.com", "Вера", events_count=1)
    fan = register(client, email="fan@example.com", name="Фанат")
    client.put(f"/api/users/{anna['user']['id']}/subscription", headers=bearer(fan))
    client.put(f"/api/users/{vera['user']['id']}/subscription", headers=bearer(fan))

    all_cards = client.get("/api/users/organizers").json()["items"]
    for_fan = client.get("/api/users/organizers", headers=bearer(fan)).json()["items"]
    next_cards = client.get(
        "/api/users/organizers?exclude_subscribed=true", headers=bearer(fan)
    ).json()["items"]
    guest_next = client.get("/api/users/organizers?exclude_subscribed=true").json()["items"]

    assert [card["id"] for card in for_fan] == [card["id"] for card in all_cards]
    assert [card["id"] for card in next_cards] == [boris["user"]["id"]]
    assert len(guest_next) == 3
