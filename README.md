# Rendezvous

[![CI](https://github.com/whosbigboy/Rendezvous_KPO_Project/actions/workflows/ci.yml/badge.svg)](https://github.com/whosbigboy/Rendezvous_KPO_Project/actions/workflows/ci.yml)
[![Release](https://github.com/whosbigboy/Rendezvous_KPO_Project/actions/workflows/release.yml/badge.svg)](https://github.com/whosbigboy/Rendezvous_KPO_Project/actions/workflows/release.yml)

Платформа для организации массовых мероприятий: организаторы публикуют события,
посетители находят их в афише, бронируют места и подписываются на организаторов.

Проект выполняется в рамках курсовой работы по дисциплине «Конструирование
программного обеспечения». Лабораторная работа №4 задала архитектуру и
функциональные требования, лабораторная работа №5 — процессы управления исходным
кодом, контроль качества и метрики.

- Подробный отчёт по ЛР5: **[LAB5_REPORT.md](./LAB5_REPORT.md)**
- Описание слоёв и файлов: [EXPLANATION.md](./EXPLANATION.md)
- Правила работы с репозиторием: [CONTRIBUTING.md](./CONTRIBUTING.md)
- История версий: [CHANGELOG.md](./CHANGELOG.md)

## Стек

| Слой            | Технологии                                                          |
| --------------- | ------------------------------------------------------------------- |
| Backend         | Python 3.11, FastAPI, Pydantic v2, Uvicorn                          |
| Хранение        | SQLAlchemy 2, PostgreSQL 16, Alembic                                |
| Frontend        | React 18, TypeScript, Vite, React Router, TanStack Query            |
| Аутентификация  | JWT (HS256), PBKDF2-HMAC-SHA256, HTTP Bearer                        |
| Домен и утилиты | TypeScript 5.8, Node.js 20+                                         |
| Тесты           | pytest, pytest-cov, Vitest (V8 coverage)                            |
| Качество кода   | Ruff, ESLint 9, Prettier, commitlint, husky                         |
| CI/CD           | GitHub Actions (3 workflow), Docker, docker compose                 |
| Метрики         | собственный сборщик: ESLint, Ruff, Radon, покрытие, Git, GitHub API |

## Структура репозитория

```text
.
├── backend/                 FastAPI-приложение
│   ├── app/
│   │   ├── api/             контроллеры и сборка зависимостей
│   │   ├── models/          доменные сущности
│   │   ├── db/              таблицы SQLAlchemy и сессии
│   │   ├── repositories/    доступ к данным (SQL и in-memory адаптеры)
│   │   ├── schemas/         Pydantic-схемы запросов и ответов
│   │   └── services/        бизнес-правила
│   ├── migrations/          миграции Alembic
│   ├── tests/               модульные и интеграционные тесты
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/                React-приложение (Vite, SPA)
├── e2e/                     Playwright-сценарии пользователя (E2E-01…E2E-13)
├── src/domain/              TypeScript-реализация доменной логики
├── scripts/
│   ├── ci/                  проверка сообщений коммитов в диапазоне
│   ├── metrics/             сборщики метрик (сложность, Git, GitHub API)
│   ├── reports/             сводный отчёт о тестировании и проверка трассируемости
│   ├── quality.mjs          локальный аналог CI-пайплайна
│   ├── test-all.mjs         единый прогон всех наборов тестов
│   └── release-notes.mjs    генератор списка изменений для релиза
├── docs/metrics/            снимки метрик по этапам разработки
├── docs/test-traceability.md  матрица «требование → тест»
├── playwright.config.ts     конфигурация E2E (Chromium, отчёты в reports/playwright)
├── .github/workflows/       ci, release, metrics, (шаблоны issue/PR)
├── docker-compose.yml       окружение: PostgreSQL, backend и web (nginx + SPA)
└── LAB5_REPORT.md           отчёт по лабораторной работе №5
```

## Быстрый старт

```bash
npm install          # зависимости + активация husky-хуков
npm run quality      # линтеры, тесты, сборка, метрики (локальный аналог CI)
```

Отдельные команды:

| Команда                     | Что делает                                                  |
| --------------------------- | ----------------------------------------------------------- |
| `npm run lint`              | ESLint по TypeScript и скриптам                             |
| `npm run lint:report`       | ESLint с JSON-отчётом в `reports/eslint.json`               |
| `npm run format:check`      | проверка форматирования Prettier                            |
| `npm run test:coverage`     | Vitest + покрытие + JSON-отчёт (домен TS)                   |
| `npm run test:web:coverage` | Vitest web-приложения с покрытием и JUnit                   |
| `npm run test:backend`      | Ruff, Radon и pytest с покрытием ветвей                     |
| `npm run test:all`          | все наборы, E2E и сводный отчёт (`--no-e2e` — без браузера) |
| `npm run e2e:up`            | поднять стек для E2E (`docker compose up --wait`)           |
| `npm run e2e`               | Playwright-сценарии против стека                            |
| `npm run e2e:down`          | остановить стек и удалить тома                              |
| `npm run report:test`       | пересобрать `reports/test-report.html`                      |
| `npm run report:open`       | открыть сводный отчёт в браузере                            |
| `npm run build`             | компиляция TypeScript в `dist/`                             |
| `npm run metrics`           | сбор метрик в `reports/metrics.json`                        |
| `npm run metrics:summary`   | таблица метрик в формате Markdown                           |
| `npm run commitlint:range`  | проверка сообщений коммитов в диапазоне                     |

Веб-приложение (страницы: афиша, мероприятие, каталог организаторов, профиль организатора,
личный кабинет, создание и редактирование встречи, уведомления, настройки):

```bash
cd frontend
npm ci
npm run dev          # http://localhost:5173, /api проксируется на :8000
npm run build        # production-сборка в frontend/dist
npm run test         # Vitest + Testing Library
```

Backend отдельно:

```bash
cd backend
py -m venv .venv
.venv\Scripts\activate
py -m pip install -e ".[dev]"
uvicorn app.main:app --reload
```

Swagger UI: `http://127.0.0.1:8000/docs`, проверка живости: `/health`.

Контейнеры (весь проект одним запуском: PostgreSQL, backend и web):

```bash
cp .env.example .env        # затем вписать собственный SECRET_KEY
python -c "import secrets; print(secrets.token_urlsafe(48))"
docker compose up --build
```

- `http://localhost:5173` — SPA (nginx раздаёт статику и проксирует `/api` на backend);
- `http://localhost:8000/docs` — Swagger UI;
- в production-режиме (`ENVIRONMENT=production`) backend не стартует с секретом
  по умолчанию из кода, поэтому `SECRET_KEY` в `.env` обязателен.

## Тестирование и отчёты

Тесты разложены по уровням: модульные и HTTP-контрактные pytest (`unit`/`api`/`sql`),
сценарные API-тесты SC-01…SC-10 (`scenario`), компонентные тесты React на Vitest
и браузерные E2E-сценарии E2E-01…E2E-13 на Playwright против реального стека
nginx + FastAPI + PostgreSQL.

```bash
npm run test:all                  # backend + domain + web + E2E + сводный отчёт
npm run test:all -- --no-e2e      # быстрый прогон без подъёма стека
npm run report:open               # открыть reports/test-report.html
```

| Отчёт                        | Где лежит                                   |
| ---------------------------- | ------------------------------------------- |
| Сводка по наборам и покрытию | `reports/test-report.html` (`.md`, `.json`) |
| Покрытие Python (HTML)       | `reports/htmlcov-python/index.html`         |
| Покрытие web (HTML)          | `reports/coverage-web/index.html`           |
| Покрытие домена TS (HTML)    | `coverage/index.html`                       |
| Playwright HTML + JUnit      | `reports/playwright/html/`, `results.xml`   |
| Трассируемость требований    | `docs/test-traceability.md`                 |

`npm run test:all` сам поднимает и гасит docker compose для E2E; в CI эти шаги
выполняет отдельный job `e2e`, а job `metrics` собирает отчёт, проверяет
трассируемость и публикует артефакт `test-reports`.

## API (текущее состояние)

Ролей нет: создать мероприятие может любой вошедший пользователь, а организатором
его делает авторство. Менять, публиковать и отменять встречу может только её автор;
остальные смотрят, бронируют, лайкают и подписываются. Защищённые эндпоинты ожидают заголовок
`Authorization: Bearer <token>`, который выдают `/api/auth/register` и
`/api/auth/login`.

| Метод    | Путь                                       | Доступ   | Назначение                                                                        |
| -------- | ------------------------------------------ | -------- | --------------------------------------------------------------------------------- |
| `GET`    | `/health`                                  | —        | проверка живости                                                                  |
| `POST`   | `/api/auth/register`                       | —        | регистрация, выдача JWT                                                           |
| `POST`   | `/api/auth/login`                          | —        | вход по e-mail и паролю                                                           |
| `POST`   | `/api/auth/logout`                         | токен    | отзыв токена (jti попадает в список отозванных до истечения `exp`)                |
| `GET`    | `/api/users/me`                            | токен    | профиль текущего пользователя                                                     |
| `GET`    | `/api/users/{id}`                          | —        | публичный профиль                                                                 |
| `GET`    | `/api/users/{id}/events`                   | —        | опубликованные мероприятия организатора                                           |
| `GET`    | `/api/users/me/events`                     | токен    | все мои встречи (черновики первыми) с фильтром по типу                            |
| `GET`    | `/api/users/me/events/summary`             | токен    | счётчики по статусам (черновики, в афише, отменённые)                             |
| `PUT`    | `/api/users/{id}/subscription`             | токен    | подписка на организатора                                                          |
| `DELETE` | `/api/users/{id}/subscription`             | токен    | отписка                                                                           |
| `GET`    | `/api/users/me/subscriptions`              | токен    | мои подписки                                                                      |
| `GET`    | `/api/users/me/followers`                  | токен    | мои подписчики                                                                    |
| `GET`    | `/api/users/me/bookings`                   | токен    | мои брони с карточками мероприятий                                                |
| `GET`    | `/api/events`                              | —        | афиша с фильтрами `event_type`, `starts_after`, `starts_before`, `q`              |
| `GET`    | `/api/events/{id}`                         | —        | карточка мероприятия со свободными местами                                        |
| `POST`   | `/api/events`                              | токен    | создание мероприятия                                                              |
| `PATCH`  | `/api/events/{id}`                         | владелец | частичное редактирование                                                          |
| `POST`   | `/api/events/{id}/publish`                 | владелец | публикация                                                                        |
| `POST`   | `/api/events/{id}/cancel`                  | владелец | отмена                                                                            |
| `POST`   | `/api/events/{id}/bookings`                | токен    | бронирование места                                                                |
| `DELETE` | `/api/events/{id}/bookings/me`             | токен    | отмена своей брони                                                                |
| `GET`    | `/api/events/{id}/participants`            | владелец | список участников                                                                 |
| `PUT`    | `/api/events/{id}/like`                    | токен    | поставить лайк (идемпотентно)                                                     |
| `DELETE` | `/api/events/{id}/like`                    | токен    | снять лайк                                                                        |
| `GET`    | `/api/users/organizers`                    | —        | авторы с опубликованными встречами; `q` — поиск, `subscribed=true` — мои подписки |
| `GET`    | `/api/users/me/likes`                      | токен    | понравившиеся мероприятия                                                         |
| `GET`    | `/api/users/me/visits`                     | токен    | история посещений                                                                 |
| `GET`    | `/api/users/me/notifications`              | токен    | уведомления                                                                       |
| `GET`    | `/api/users/me/notifications/unread-count` | токен    | число непрочитанных                                                               |
| `POST`   | `/api/users/me/notifications/{id}/read`    | токен    | отметить прочитанным                                                              |

Фронтенд использует эти же эндпоинты: афиша, карточка мероприятия и личный
кабинет работают на живом API, а действия без входа (бронь, лайк, подписка)
открывают окно регистрации.

## Метрики

`npm run metrics` собирает 13 метрик: дефекты линтеров, плотность дефектов,
цикломатическую сложность, покрытие строк и ветвей, количество и время тестов,
частоту и размер коммитов, время жизни веток, активность pull request, время и
стабильность пайплайна. Результат — `reports/metrics.json`, история — в
`reports/metrics-history.json`, снимки этапов — в `docs/metrics/`.
