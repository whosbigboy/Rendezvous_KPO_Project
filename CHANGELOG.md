# Changelog

Формат основан на [Keep a Changelog](https://keepachangelog.com/ru/1.1.0/),
версии следуют [семантическому версионированию](https://semver.org/lang/ru/).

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

[1.0.0]: https://github.com/whosbigboy/------/releases/tag/v1.0.0
