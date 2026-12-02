# Rendezvous Backend

FastAPI-сервис платформы организации массовых мероприятий: аккаунты, роли,
мероприятия, бронирования и подписки.

```bash
py -m venv .venv
.venv\Scripts\activate
py -m pip install -e ".[dev]"
uvicorn app.main:app --reload
```

- Swagger UI: `http://127.0.0.1:8000/docs`
- Проверка живости: `http://127.0.0.1:8000/health`

Запуск в контейнере из корня репозитория:

```bash
docker compose up --build
```

## Слои приложения

```text
api/controllers → services → repositories → models
```

- `controllers` принимают HTTP-запросы и описывают контракт (Pydantic-схемы);
- `services` содержат бизнес-правила: даты, права, лимиты мест, уникальность;
- `repositories` отвечают за хранение (сейчас in-memory, далее PostgreSQL);
- `models` — доменные объекты без зависимостей от FastAPI и SQL.

Исключения домена (`services/errors.py`) несут HTTP-код, поэтому контроллеры
не дублируют обработку ошибок — её выполняет один обработчик в `main.py`.

## Аутентификация и роли

Пароль хранится как PBKDF2-HMAC-SHA256 с индивидуальной солью. Вход выдаёт JWT
(HS256, срок жизни 60 минут), который передаётся заголовком
`Authorization: Bearer <token>`.

| Роль        | Возможности                                                                                |
| ----------- | ------------------------------------------------------------------------------------------ |
| `user`      | просмотр афиши, бронирование, отмена брони, подписки, личный кабинет                       |
| `organizer` | дополнительно создание, редактирование, публикация и отмена мероприятий, список участников |

## Основные эндпоинты

| Метод            | Путь                                                                     | Доступ      |
| ---------------- | ------------------------------------------------------------------------ | ----------- |
| `POST`           | `/api/auth/register`, `/api/auth/login`                                  | без токена  |
| `GET`            | `/api/users/me`, `/api/users/me/bookings`, `/api/users/me/subscriptions` | токен       |
| `PUT` / `DELETE` | `/api/users/{id}/subscription`                                           | токен       |
| `GET`            | `/api/users/{id}`, `/api/users/{id}/events`                              | без токена  |
| `GET`            | `/api/events`, `/api/events/{id}`                                        | без токена  |
| `POST`           | `/api/events`                                                            | организатор |
| `PATCH`          | `/api/events/{id}`                                                       | владелец    |
| `POST`           | `/api/events/{id}/publish`, `/cancel`                                    | владелец    |
| `POST`           | `/api/events/{id}/bookings`                                              | токен       |
| `DELETE`         | `/api/events/{id}/bookings/me`                                           | токен       |
| `GET`            | `/api/events/{id}/participants`                                          | владелец    |

## Тесты

```bash
py -m pytest            # 73 теста, покрытие 95 %, порог 85 %
py -m ruff check app tests
py -m ruff format --check app tests
```

Тесты используют общие репозитории через `app.dependency_overrides`, поэтому
каждый тест получает чистое хранилище и не зависит от порядка запуска.
