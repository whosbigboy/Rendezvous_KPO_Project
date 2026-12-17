"""Сквозные сценарии пользователя от первого лица (SC-01…SC-10).

Каждый тест — законченная история одного-двух пользователей: от регистрации
до брони, лайка, подписки или уведомления. Сценарии SC-01…SC-09 идут на
in-memory-репозиториях, SC-10 дополнительно проверяет тот же путь на SQL-слое
(SQLite в памяти, как в test_sql_repositories.py).
"""

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

import app.db.tables  # noqa: F401  # регистрирует таблицы
from app.api.dependencies import get_session
from app.db.base import Base
from app.main import app
from tests.helpers import bearer, create_event, future, publish, register

pytestmark = pytest.mark.scenario


def _follow(client: TestClient, follower: dict, organizer: dict) -> None:
    response = client.put(
        f"/api/users/{organizer['user']['id']}/subscription", headers=bearer(follower)
    )
    assert response.status_code == 204, response.text


@pytest.fixture
def sql_client() -> Iterator[TestClient]:
    """Тот же API, но репозитории читают и пишут через SQLAlchemy-сессию."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, expire_on_commit=False)

    def override_session() -> Iterator[Session]:
        session = factory()
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    app.dependency_overrides[get_session] = override_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    engine.dispose()


def test_sc_01_guest_journey_register_publish_book(client: TestClient) -> None:
    """Посетитель регистрируется, находит встречу в афише, бронирует и отменяет бронь."""
    visitor = register(client, email="visitor@example.com", name="Мария Гость")
    assert client.get("/api/events").json()["items"] == []

    organizer = register(client, email="organizer@example.com", name="Пётр Автор")
    event = create_event(client, bearer(organizer), title="Знакомство с Rendezvous", capacity=3)
    published = publish(client, event["id"], bearer(organizer))
    assert published["status"] == "published"

    feed = client.get("/api/events").json()
    assert [item["id"] for item in feed["items"]] == [event["id"]]

    booked = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))
    assert booked.status_code == 201
    assert booked.json()["status"] == "active"

    card = client.get(f"/api/events/{event['id']}").json()
    assert card["booked_count"] == 1
    assert card["available_seats"] == 2

    my_bookings = client.get("/api/users/me/bookings", headers=bearer(visitor)).json()["items"]
    assert len(my_bookings) == 1
    assert my_bookings[0]["event"]["title"] == "Знакомство с Rendezvous"
    assert my_bookings[0]["booking"]["status"] == "active"

    cancelled = client.delete(f"/api/events/{event['id']}/bookings/me", headers=bearer(visitor))
    assert cancelled.status_code == 204
    assert client.get(f"/api/events/{event['id']}").json()["booked_count"] == 0


def test_sc_02_organizer_draft_edit_publish(client: TestClient) -> None:
    """Автор создаёт черновик, правит его и публикует: только после публикации встреча в афише."""
    organizer = register(client, email="author@example.com", name="Анна Автор")
    headers = bearer(organizer)
    draft = create_event(client, headers, title="Черновик вечера", capacity=4)

    assert client.get("/api/events").json()["items"] == []

    updated = client.patch(
        f"/api/events/{draft['id']}", headers=headers, json={"title": "Вечер поэзии"}
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Вечер поэзии"
    assert updated.json()["status"] == "draft"

    published = publish(client, draft["id"], headers)
    assert published["status"] == "published"

    feed = client.get("/api/events").json()["items"]
    assert [item["title"] for item in feed] == ["Вечер поэзии"]

    mine = client.get("/api/users/me/events", headers=headers).json()["items"]
    assert [item["title"] for item in mine] == ["Вечер поэзии"]
    summary = client.get("/api/users/me/events/summary", headers=headers).json()
    assert summary == {"draft": 0, "published": 1, "cancelled": 0}


def test_sc_03_ownership_guard(client: TestClient) -> None:
    """Чужую встречу нельзя править, публиковать или отменять; участники видны только автору."""
    owner = register(client, email="owner@example.com", name="Владелец")
    stranger = register(client, email="stranger@example.com", name="Посторонний")
    owner_headers = bearer(owner)
    stranger_headers = bearer(stranger)
    event = create_event(client, owner_headers, title="Чужая встреча")
    publish(client, event["id"], owner_headers)

    assert (
        client.patch(
            f"/api/events/{event['id']}", headers=stranger_headers, json={"title": "X"}
        ).status_code
        == 403
    )
    assert (
        client.post(f"/api/events/{event['id']}/publish", headers=stranger_headers).status_code
        == 403
    )
    assert (
        client.post(f"/api/events/{event['id']}/cancel", headers=stranger_headers).status_code
        == 403
    )
    assert (
        client.get(f"/api/events/{event['id']}/participants", headers=stranger_headers).status_code
        == 403
    )

    participants = client.get(f"/api/events/{event['id']}/participants", headers=owner_headers)
    assert participants.status_code == 200
    assert participants.json()["items"] == []


def test_sc_04_booking_limit_and_double_booking(client: TestClient) -> None:
    """Одно место: повторная бронь — конфликт, второму мест нет, после отмены место свободно."""
    organizer = register(client, email="organizer@example.com", name="Организатор")
    headers = bearer(organizer)
    event = create_event(client, headers, title="Единственное место", capacity=1)
    publish(client, event["id"], headers)
    first = register(client, email="first@example.com", name="Первый")
    second = register(client, email="second@example.com", name="Второй")

    booked = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(first))
    assert booked.status_code == 201

    twice = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(first))
    assert twice.status_code == 409
    assert "already booked" in twice.json()["detail"]

    full = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(second))
    assert full.status_code == 409
    assert "No seats left" in full.json()["detail"]

    released = client.delete(f"/api/events/{event['id']}/bookings/me", headers=bearer(first))
    assert released.status_code == 204
    assert client.get(f"/api/events/{event['id']}").json()["available_seats"] == 1

    after_release = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(second))
    assert after_release.status_code == 201
    assert client.get(f"/api/events/{event['id']}").json()["booked_count"] == 1


def test_sc_05_like_subscribe_notification_flow(client: TestClient) -> None:
    """Подписчик получает уведомление о публикации, читает его; автор о своей публикации — нет."""
    organizer = register(client, email="organizer@example.com", name="Анна Автор")
    follower = register(client, email="follower@example.com", name="Фанат")
    _follow(client, follower, organizer)

    assert client.get(
        "/api/users/me/notifications/unread-count", headers=bearer(follower)
    ).json() == {"unread": 0}
    event = create_event(client, bearer(organizer), title="Зимний вечер читателей")
    publish(client, event["id"], bearer(organizer))

    unread = client.get("/api/users/me/notifications/unread-count", headers=bearer(follower))
    assert unread.json() == {"unread": 1}

    items = client.get("/api/users/me/notifications", headers=bearer(follower)).json()["items"]
    assert len(items) == 1
    notification = items[0]
    assert notification["kind"] == "event_published"
    assert "Зимний вечер читателей" in notification["message"]
    assert "Анна Автор" in notification["message"]
    assert notification["event_id"] == event["id"]
    assert notification["read_at"] is None

    read = client.post(
        f"/api/users/me/notifications/{notification['id']}/read", headers=bearer(follower)
    )
    assert read.status_code == 200
    assert read.json()["read_at"] is not None
    assert client.get(
        "/api/users/me/notifications/unread-count", headers=bearer(follower)
    ).json() == {"unread": 0}

    own = client.get("/api/users/me/notifications", headers=bearer(organizer)).json()["items"]
    assert own == []


def test_sc_06_like_idempotent_and_organizer_notified(client: TestClient) -> None:
    """Лайк идемпотентен и уведомляет автора один раз; снятие лайка убирает встречу из списка."""
    organizer = register(client, email="organizer@example.com", name="Анна Автор")
    visitor = register(client, email="visitor@example.com", name="Пётр Гость")
    headers = bearer(organizer)
    event = create_event(client, headers, title="Python и кофе")
    publish(client, event["id"], headers)

    first = client.put(f"/api/events/{event['id']}/like", headers=bearer(visitor))
    second = client.put(f"/api/events/{event['id']}/like", headers=bearer(visitor))
    assert first.status_code == 200
    assert first.json() == {"liked": True, "like_count": 1}
    assert second.json() == {"liked": True, "like_count": 1}

    notifications = client.get("/api/users/me/notifications", headers=headers).json()["items"]
    assert [item["kind"] for item in notifications] == ["event_liked"]
    assert "Пётр Гость" in notifications[0]["message"]
    assert "Python и кофе" in notifications[0]["message"]

    liked = client.get("/api/users/me/likes", headers=bearer(visitor)).json()["items"]
    assert [item["title"] for item in liked] == ["Python и кофе"]
    assert liked[0]["liked_by_me"] is True

    unliked = client.delete(f"/api/events/{event['id']}/like", headers=bearer(visitor))
    assert unliked.status_code == 200
    assert unliked.json() == {"liked": False, "like_count": 0}
    assert client.get("/api/users/me/likes", headers=bearer(visitor)).json()["items"] == []


def test_sc_07_cancel_event_blocks_new_bookings(client: TestClient) -> None:
    """Отмена встречи: она пропадает из афиши, новые брони отклоняются, статус меняется.

    Отдельного уведомления об отмене в продукте нет: автор получает только
    уведомление о брони участника, отмена видна статусом встречи в карточке и кабинете.
    """
    organizer = register(client, email="organizer@example.com", name="Анна Автор")
    headers = bearer(organizer)
    event = create_event(client, headers, title="Отменяемая встреча", capacity=5)
    publish(client, event["id"], headers)
    participant = register(client, email="participant@example.com", name="Участник")
    latecomer = register(client, email="latecomer@example.com", name="Опоздавший")
    assert (
        client.post(f"/api/events/{event['id']}/bookings", headers=bearer(participant)).status_code
        == 201
    )

    cancelled = client.post(f"/api/events/{event['id']}/cancel", headers=headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    assert client.get(f"/api/events/{event['id']}").json()["status"] == "cancelled"
    assert client.get("/api/events").json()["items"] == []
    assert client.get("/api/events").json()["total"] == 0

    late_booking = client.post(f"/api/events/{event['id']}/bookings", headers=bearer(latecomer))
    assert late_booking.status_code == 409
    assert "published" in late_booking.json()["detail"]

    mine = client.get("/api/users/me/events", headers=headers).json()["items"]
    assert [(item["title"], item["status"]) for item in mine] == [
        ("Отменяемая встреча", "cancelled")
    ]
    organizer_notifications = client.get("/api/users/me/notifications", headers=headers).json()[
        "items"
    ]
    assert [item["kind"] for item in organizer_notifications] == ["event_booked"]
    assert (
        client.get("/api/users/me/notifications", headers=bearer(participant)).json()["items"] == []
    )


def test_sc_08_feed_filters_and_pagination(client: TestClient) -> None:
    """Афиша: фильтр по типу, поиск, постраничная выдача и лента подписок."""
    anna = register(client, email="anna@example.com", name="Анна")
    boris = register(client, email="boris@example.com", name="Борис")
    fan = register(client, email="fan@example.com", name="Фанат")

    concert = create_event(
        client, bearer(anna), title="Симфонический вечер", event_type="concert", starts_at=future(2)
    )
    lecture = create_event(
        client, bearer(anna), title="Лекция о шрифтах", event_type="lecture", starts_at=future(5)
    )
    meetup = create_event(
        client, bearer(boris), title="Python meetup", event_type="meetup", starts_at=future(3)
    )
    for author, event in ((anna, concert), (anna, lecture), (boris, meetup)):
        publish(client, event["id"], bearer(author))

    by_type = client.get("/api/events", params={"event_type": "concert"}).json()
    by_query = client.get("/api/events", params={"q": "python"}).json()
    assert [item["id"] for item in by_type["items"]] == [concert["id"]]
    assert [item["id"] for item in by_query["items"]] == [meetup["id"]]

    page_one = client.get("/api/events", params={"limit": 1, "offset": 0}).json()
    page_two = client.get("/api/events", params={"limit": 1, "offset": 1}).json()
    assert page_one["total"] == page_two["total"] == 3
    assert (page_one["limit"], page_one["offset"]) == (1, 0)
    assert (page_two["limit"], page_two["offset"]) == (1, 1)
    assert page_one["items"][0]["id"] != page_two["items"][0]["id"]
    assert [item["title"] for item in page_one["items"] + page_two["items"]] == [
        "Симфонический вечер",
        "Python meetup",
    ]

    _follow(client, fan, anna)
    subscribed = client.get("/api/events", params={"subscribed": True}, headers=bearer(fan)).json()
    assert subscribed["total"] == 2
    assert [item["title"] for item in subscribed["items"]] == [
        "Симфонический вечер",
        "Лекция о шрифтах",
    ]


def test_sc_09_public_profile_and_organizers_catalog(client: TestClient) -> None:
    """Публичный профиль без e-mail, счётчики в каталоге, поиск по имени и подписка."""
    anna = register(client, email="anna@example.com", name="Анна Книжная")
    boris = register(client, email="boris@example.com", name="Борис Звук")
    visitor = register(client, email="visitor@example.com", name="Гость")
    anna_headers = bearer(anna)

    visible = create_event(client, anna_headers, title="Читальный вечер")
    publish(client, visible["id"], anna_headers)
    create_event(client, anna_headers, title="Черновик")
    boris_event = create_event(client, bearer(boris), title="Звуковой вечер")
    publish(client, boris_event["id"], bearer(boris))

    cards = client.get("/api/users/organizers").json()["items"]
    anna_card = next(card for card in cards if card["id"] == anna["user"]["id"])
    assert anna_card["events_count"] == 1
    assert anna_card["followers_count"] == 0

    profile = client.get(f"/api/users/{anna['user']['id']}").json()
    assert "email" not in profile
    assert profile["events_count"] == 1

    _follow(client, visitor, anna)

    updated_profile = client.get(f"/api/users/{anna['user']['id']}").json()
    assert updated_profile["followers_count"] == 1
    updated_card = next(
        card
        for card in client.get("/api/users/organizers").json()["items"]
        if card["id"] == anna["user"]["id"]
    )
    assert updated_card["followers_count"] == 1

    public_events = client.get(f"/api/users/{anna['user']['id']}/events").json()["items"]
    assert [item["title"] for item in public_events] == ["Читальный вечер"]

    found = client.get("/api/users/organizers", params={"q": "анна"}).json()["items"]
    assert [card["id"] for card in found] == [anna["user"]["id"]]


def test_sc_10_logout_revokes_token_and_sql_journey(
    client: TestClient, sql_client: TestClient
) -> None:
    """Выход отзывает токен; тот же путь «регистрация → публикация → бронь» проходит на SQL."""
    memory_user = register(client, email="memory@example.com", name="Память")
    logout = client.post("/api/auth/logout", headers=bearer(memory_user))
    assert logout.status_code == 204
    assert client.get("/api/users/me", headers=bearer(memory_user)).status_code == 401

    organizer = register(sql_client, email="sql-organizer@example.com", name="SQL Автор")
    visitor = register(sql_client, email="sql-visitor@example.com", name="SQL Гость")
    event = create_event(sql_client, bearer(organizer), title="SQL встреча", capacity=2)
    published = publish(sql_client, event["id"], bearer(organizer))
    assert published["status"] == "published"

    booked = sql_client.post(f"/api/events/{event['id']}/bookings", headers=bearer(visitor))
    assert booked.status_code == 201
    card = sql_client.get(f"/api/events/{event['id']}").json()
    assert card["booked_count"] == 1
    assert card["available_seats"] == 1

    cancelled = sql_client.delete(f"/api/events/{event['id']}/bookings/me", headers=bearer(visitor))
    assert cancelled.status_code == 204
    assert sql_client.get(f"/api/events/{event['id']}").json()["booked_count"] == 0

    sql_logout = sql_client.post("/api/auth/logout", headers=bearer(visitor))
    assert sql_logout.status_code == 204
    assert sql_client.get("/api/users/me", headers=bearer(visitor)).status_code == 401
