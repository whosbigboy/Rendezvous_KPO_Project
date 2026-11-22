# Rendezvous Backend

FastAPI-сервис платформы организации массовых мероприятий.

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

Слои приложения: `api/controllers` → `services` → `repositories` → `models`.
Хранилище сейчас in-memory (`InMemoryEventRepository`), замена на PostgreSQL
описана в `../EXPLANATION.md` и в отчёте по лабораторной работе №5.
