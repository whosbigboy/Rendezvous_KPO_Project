"""Демо-данные для скриншотов: организаторы, встречи, брони, лайки."""

import json
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = "http://localhost:8000"
PASSWORD = "rendezvous"


def call(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(BASE + path, data=data, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(request) as response:
            payload = response.read()
            return response.status, json.loads(payload) if payload else None
    except urllib.error.HTTPError as error:
        payload = error.read()
        raise SystemExit(f"{method} {path} -> {error.code}: {payload[:200]}")


def register(email, name, role):
    status, body = call(
        "POST",
        "/api/auth/register",
        {"email": email, "name": name, "password": PASSWORD, "role": role},
    )
    if status == 409:
        status, body = call("POST", "/api/auth/login", {"email": email, "password": PASSWORD})
    assert status in (200, 201), body
    return body


LOCAL_TZ = timezone(timedelta(hours=4))


def when(days, hour):
    """Даты задаются по местному времени, чтобы афиша показывала вечерние часы."""
    moment = datetime.now(LOCAL_TZ) + timedelta(days=days)
    return moment.replace(hour=hour, minute=0, second=0, microsecond=0).isoformat()


ORGANIZERS = [
    ("anna@rendezvous.ru", "Анна Организатор"),
    ("domknigi@rendezvous.ru", "Дом книги на Венце"),
    ("ton@rendezvous.ru", "Мастерская «Тон»"),
]

EVENTS = [
    (
        "anna@rendezvous.ru",
        {
            "title": "Python и кофе: вечер разборов кода",
            "event_type": "lecture",
            "description": (
                "Разбираем три реальных пул-реквеста: как читать чужой код, где искать "
                "причину падения и почему тесты важнее скорости. Формат — живой диалог, "
                "без слайдов на сто страниц."
                "\n\n"
                "Приходите с ноутбуком: вторая половина вечера — практика на небольшом "
                "сервисе. Кофе и печенье включены в стоимость."
            ),
            "starts_at": when(7, 19),
            "duration_minutes": 120,
            "capacity": 30,
            "price": 300,
        },
    ),
    (
        "anna@rendezvous.ru",
        {
            "title": "Тесты, которые не врут: пишем контрактные проверки",
            "event_type": "workshop",
            "description": (
                "Практикум на два часа: берём сервис без тестов и доводим покрытие до "
                "девяноста процентов, не превращая набор проверок в бессмысленный ритуал."
                "\n\n"
                "Разбираем, что проверять на уровне репозитория, что на уровне сервиса и "
                "зачем нужны тесты HTTP-контракта."
            ),
            "starts_at": when(16, 18),
            "duration_minutes": 120,
            "capacity": 20,
            "price": 500,
        },
    ),
    (
        "domknigi@rendezvous.ru",
        {
            "title": "Квартет у камина: вечер французского шансона",
            "event_type": "music",
            "description": (
                "Четыре музыканта, старые записи Эдит Пиаф и тихий зал книжного магазина. "
                "Программа — полтора часа без антракта, между номерами читаем короткие "
                "отрывки из французских мемуаров."
                "\n\n"
                "Вход свободный, регистрация нужна только для подсчёта мест."
            ),
            "starts_at": when(11, 20),
            "duration_minutes": 90,
            "capacity": 40,
            "price": 0,
        },
    ),
    (
        "domknigi@rendezvous.ru",
        {
            "title": "Тихий город: архитектурная прогулка по центру",
            "event_type": "walk",
            "description": (
                "Два часа медленной ходьбы по кварталам, где почти нет вывесок: "
                "разглядываем фасады, слушаем историю домов и учимся смотреть на "
                "привычные улицы как на чертежи."
                "\n\n"
                "Группа до пятнадцати человек, чтобы было слышно без громкоговорителя."
            ),
            "starts_at": when(14, 12),
            "duration_minutes": 120,
            "capacity": 15,
            "price": 450,
        },
    ),
    (
        "ton@rendezvous.ru",
        {
            "title": "Мастерская гравюры: открытый стол",
            "event_type": "workshop",
            "description": (
                "Пробуем линогравюру: один штамп, одна краска, десять оттисков. "
                "Материалы включены, инструменты даём на месте."
                "\n\n"
                "Приходите в одежде, которую не жалко испачкать."
            ),
            "starts_at": when(9, 17),
            "duration_minutes": 180,
            "capacity": 12,
            "price": 900,
        },
    ),
    (
        "ton@rendezvous.ru",
        {
            "title": "Медленное чтение: разбираем один рассказ",
            "event_type": "lecture",
            "description": (
                "Читаем короткий рассказ вслух и разговариваем о нём два часа. "
                "Текст выдаём распечаткой, знать его заранее не нужно."
            ),
            "starts_at": when(21, 19),
            "duration_minutes": 120,
            "capacity": 14,
            "price": 200,
        },
    ),
]


def main() -> None:
    tokens = {}
    for email, name in ORGANIZERS:
        tokens[email] = register(email, name, "organizer")["access_token"]
    visitor = register("ivan@rendezvous.ru", "Иван Посетитель", "user")
    visitor_token = visitor["access_token"]

    event_ids = []
    for email, payload in EVENTS:
        status, event = call("POST", "/api/events", payload, tokens[email])
        assert status == 201, event
        call("POST", f"/api/events/{event['id']}/publish", token=tokens[email])
        event_ids.append(event["id"])

    anna_id = call("GET", "/api/users/me", token=tokens["anna@rendezvous.ru"])[1]["id"]
    call("PUT", f"/api/users/{anna_id}/subscription", token=visitor_token)

    # Свежая встреча после подписки — у посетителя появляется уведомление.
    status, late = call(
        "POST",
        "/api/events",
        {
            "title": "Зимний вечер читателей",
            "event_type": "lecture",
            "description": "Читаем вслух короткие рассказы о зиме и пьём чай.",
            "starts_at": when(12, 19),
            "duration_minutes": 90,
            "capacity": 24,
            "price": 0,
        },
        tokens["anna@rendezvous.ru"],
    )
    assert status == 201, late
    call("POST", f"/api/events/{late['id']}/publish", token=tokens["anna@rendezvous.ru"])

    for event_id in event_ids[:2]:
        call("POST", f"/api/events/{event_id}/bookings", token=visitor_token)
    for event_id in event_ids[:3]:
        call("PUT", f"/api/events/{event_id}/like", token=visitor_token)

    print(json.dumps({"token": visitor_token, "events": event_ids, "anna": anna_id}))


if __name__ == "__main__":
    main()
