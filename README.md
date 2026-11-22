# Rendezvous

[![CI](https://github.com/whosbigboy/------/actions/workflows/ci.yml/badge.svg)](https://github.com/whosbigboy/------/actions/workflows/ci.yml)
[![Release](https://github.com/whosbigboy/------/actions/workflows/release.yml/badge.svg)](https://github.com/whosbigboy/------/actions/workflows/release.yml)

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
│   │   ├── repositories/    доступ к данным (in-memory адаптер)
│   │   ├── schemas/         Pydantic-схемы запросов и ответов
│   │   └── services/        бизнес-правила
│   ├── tests/               модульные и интеграционные тесты
│   ├── Dockerfile
│   └── pyproject.toml
├── src/domain/              TypeScript-реализация доменной логики
├── scripts/
│   ├── ci/                  проверка сообщений коммитов в диапазоне
│   ├── metrics/             сборщики метрик (сложность, Git, GitHub API)
│   ├── quality.mjs          локальный аналог CI-пайплайна
│   └── release-notes.mjs    генератор списка изменений для релиза
├── docs/metrics/            снимки метрик по этапам разработки
├── .github/workflows/       ci, release, metrics, (шаблоны issue/PR)
├── docker-compose.yml       тестовое окружение backend + PostgreSQL
└── LAB5_REPORT.md           отчёт по лабораторной работе №5
```

## Быстрый старт

```bash
npm install          # зависимости + активация husky-хуков
npm run quality      # линтеры, тесты, сборка, метрики (локальный аналог CI)
```

Отдельные команды:

| Команда                    | Что делает                                    |
| -------------------------- | --------------------------------------------- |
| `npm run lint`             | ESLint по TypeScript и скриптам               |
| `npm run lint:report`      | ESLint с JSON-отчётом в `reports/eslint.json` |
| `npm run format:check`     | проверка форматирования Prettier              |
| `npm run test:coverage`    | Vitest + покрытие + JSON-отчёт                |
| `npm run test:backend`     | Ruff, Radon и pytest с покрытием ветвей       |
| `npm run build`            | компиляция TypeScript в `dist/`               |
| `npm run metrics`          | сбор метрик в `reports/metrics.json`          |
| `npm run metrics:summary`  | таблица метрик в формате Markdown             |
| `npm run commitlint:range` | проверка сообщений коммитов в диапазоне       |

Backend отдельно:

```bash
cd backend
py -m venv .venv
.venv\Scripts\activate
py -m pip install -e ".[dev]"
uvicorn app.main:app --reload
```

Swagger UI: `http://127.0.0.1:8000/docs`, проверка живости: `/health`.

Контейнеры:

```bash
docker compose up --build   # backend на :8000 + PostgreSQL
```

## API (текущее состояние)

| Метод   | Путь                             | Назначение                                                           |
| ------- | -------------------------------- | -------------------------------------------------------------------- |
| `GET`   | `/health`                        | проверка живости                                                     |
| `POST`  | `/api/events`                    | создание мероприятия                                                 |
| `GET`   | `/api/events`                    | афиша с фильтрами `event_type`, `starts_after`, `starts_before`, `q` |
| `GET`   | `/api/events/{id}`               | карточка мероприятия                                                 |
| `PATCH` | `/api/events/{id}`               | частичное редактирование (заголовок `Organizer-Id`)                  |
| `POST`  | `/api/events/{id}/publish`       | публикация (заголовок `Organizer-Id`)                                |
| `POST`  | `/api/events/{id}/cancel`        | отмена (заголовок `Organizer-Id`)                                    |
| `POST`  | `/api/events/{id}/registrations` | бронирование места                                                   |

Полный функционал из ЛР4 (пользователи, лайки, подписки, уведомления, React-SPA)
описан в разделе 7 отчёта вместе с планом реализации.

## Метрики

`npm run metrics` собирает 13 метрик: дефекты линтеров, плотность дефектов,
цикломатическую сложность, покрытие строк и ветвей, количество и время тестов,
частоту и размер коммитов, время жизни веток, активность pull request, время и
стабильность пайплайна. Результат — `reports/metrics.json`, история — в
`reports/metrics-history.json`, снимки этапов — в `docs/metrics/`.
