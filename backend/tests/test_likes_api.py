"""Лайки: идемпотентность, счётчик и личный список понравившегося."""

from fastapi.testclient import TestClient

from tests.helpers import VISITOR_EMAIL, bearer, create_event, publish, register


def test_like_is_idempotent_and_counted(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))

    first = client.put(f"/api/events/{event['id']}/like", headers=bearer(visitor))
    assert first.status_code == 200, first.text
    assert first.json() == {"liked": True, "like_count": 1}

    second = client.put(f"/api/events/{event['id']}/like", headers=bearer(visitor))
    assert second.status_code == 200
    assert second.json() == {"liked": True, "like_count": 1}


def test_like_requires_authentication(client: TestClient) -> None:
    organizer = register(client)
    event = create_event(client, bearer(organizer))

    response = client.put(f"/api/events/{event['id']}/like")

    assert response.status_code == 401


def test_like_rejects_draft_and_unknown_event(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    draft = create_event(client, bearer(organizer))

    assert client.put(f"/api/events/{draft['id']}/like", headers=bearer(visitor)).status_code == 409
    unknown = "0f1e0f9c-0000-4000-8000-000000000000"
    assert client.put(f"/api/events/{unknown}/like", headers=bearer(visitor)).status_code == 404


def test_unlike_removes_and_is_idempotent(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))
    client.put(f"/api/events/{event['id']}/like", headers=bearer(visitor))

    first = client.delete(f"/api/events/{event['id']}/like", headers=bearer(visitor))
    assert first.status_code == 200
    assert first.json() == {"liked": False, "like_count": 0}

    second = client.delete(f"/api/events/{event['id']}/like", headers=bearer(visitor))
    assert second.json() == {"liked": False, "like_count": 0}


def test_event_card_shows_likes_for_authenticated_viewer(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))
    client.put(f"/api/events/{event['id']}/like", headers=bearer(visitor))

    anonymous = client.get(f"/api/events/{event['id']}").json()
    assert anonymous["like_count"] == 1
    assert anonymous["liked_by_me"] is False

    as_visitor = client.get(f"/api/events/{event['id']}", headers=bearer(visitor)).json()
    assert as_visitor["liked_by_me"] is True

    as_organizer = client.get(f"/api/events/{event['id']}", headers=bearer(organizer)).json()
    assert as_organizer["like_count"] == 1
    assert as_organizer["liked_by_me"] is False


def test_my_likes_returns_only_published(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    published = create_event(client, bearer(organizer), title="Published one")
    publish(client, published["id"], bearer(organizer))
    draft = create_event(client, bearer(organizer), title="Draft one")
    client.put(f"/api/events/{published['id']}/like", headers=bearer(visitor))

    response = client.get("/api/users/me/likes", headers=bearer(visitor))
    assert response.status_code == 200
    titles = [item["title"] for item in response.json()]
    assert titles == ["Published one"]
    assert all(item["id"] != draft["id"] for item in response.json())


def test_organizer_sees_like_count_on_own_event(client: TestClient) -> None:
    organizer = register(client)
    visitor = register(client, email=VISITOR_EMAIL, role="user")
    event = create_event(client, bearer(organizer))
    publish(client, event["id"], bearer(organizer))
    client.put(f"/api/events/{event['id']}/like", headers=bearer(visitor))

    listed = client.get("/api/events").json()
    assert [item["like_count"] for item in listed] == [1]
