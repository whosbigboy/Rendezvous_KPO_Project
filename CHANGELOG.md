# Changelog

Формат основан на [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/),
версии следуют [семантическому версионированию](https://semver.org/lang/ru/).

## [1.1.0] - 2026-12-02

Прототип по лабораторной работе №6: аккаунты, роли, бронирования и подписки.

### Добавлено

- Сущности `User`, `Booking`, `Subscription` и репозитории для них.
- Хеширование паролей PBKDF2-HMAC-SHA256 с индивидуальной солью, JWT (HS256)
  со сроком жизни 60 минут и зависимость FastAPI `current_user`.
- Эндпоинты `/api/auth/register` и `/api/auth/login`, профиль `/api/users/me`.
- Разграничение ролей: создание и ведение мероприятий доступно только
  организатору, изменение — только владельцу (403 вместо прежнего заголовка
  `Organizer-Id`).
- Бронирования: `POST /api/events/{id}/bookings`, отмена
  `DELETE /api/events/{id}/bookings/me`, список участников для организатора и
  «мои брони» с карточками мероприятий.
- Подписки на организатора: `PUT`/`DELETE /api/users/{id}/subscription`,
  списки подписок и подписчиков, запрет подписки на себя.
- В ответе мероприятия появились `booked_count` и `available_seats`; проверка
  вместимости учитывает только активные брони.
- 47 новых тестов: 73 всего, покрытие 95 %.

### Изменено

- `Event.organizer_id` стал идентификатором пользователя (`UUID`), список
  участников больше не хранится в мероприятии — он вычисляется по броням.
- Ошибки домена вынесены в `services/errors.py` и переводятся в HTTP-коды
  одним обработчиком.
- Версия API — 1.1.0.

### Удалено

- Заголовок `Organizer-Id` и эндпоинт `POST /api/events/{id}/registrations`,
  заменённый бронированиями.

## [1.0.0] - 2026-11-22

Первый релиз: инфраструктура лабораторной работы №5 и расширенное ядро
backend-приложения.

### Добавлено

- Каркас проекта: TypeScript-домен `src/domain/events.ts`, FastAPI-приложение,
  конфигурации ESLint, Prettier, TypeScript и Vitest.
- Сборка зависимостей FastAPI (`app/api/dependencies.py`) с подменой репозитория
  в тестах.
- Эндпоинты `GET /api/events/{id}`, `PATCH /api/events/{id}`,
  `POST /api/events/{id}/cancel` и фильтры афиши по типу, датам и тексту.
- Поля мероприятия `event_type`, `duration_minutes`, `price` и схема
  частичного обновления `UpdateEventRequest`.
- 26 тестов backend (сервис, репозиторий, HTTP-контракт) и порог покрытия 85%
  с учётом ветвлений.
- Docker-образ backend (non-root, healthcheck) и `docker-compose.yml`
  с PostgreSQL для тестового окружения.
- CI-пайплайн: проверка сообщений коммитов, качество frontend и backend,
  smoke-тест образа, развёртывание в тестовом окружении, job метрик.
- Workflow релиза по тегу и еженедельный снимок метрик.
- Сборщик 13 метрик качества с историей по этапам и Markdown-сводкой.
- Документация: `LAB5_REPORT.md`, `CONTRIBUTING.md`, шаблоны issue и pull request,
  `CODEOWNERS`, `.editorconfig`.
- Git-хуки: `commit-msg` (commitlint) и `pre-commit` (ESLint + Prettier).

### Изменено

- Сообщения коммитов приведены к Conventional Commits; история перестроена
  через ветки `ci/quality-gates`, `test/backend-quality`, `feat/metrics`,
  `chore/dev-experience`, `docs/lab5-report`.
- `EventService` работает через неизменяемые копии сущности (`dataclasses.replace`),
  что исключает случайное изменение состояния в обход репозитория.

### Исправлено

- Тесты больше не зависят от порядка выполнения: хранилище сбрасывается перед
  каждым тестом через `dependency_overrides`.
- `README` (пустой файл) удалён, документация сведена в `README.md`.
- Исключены из Git артефакты `__pycache__`, `.pytest_cache`, `.ruff_cache`,
  `*.egg-info`, `.coverage`.

[1.0.0]: https://github.com/whosbigboy/Rendezvous_KPO_Project/releases/tag/v1.0.0
