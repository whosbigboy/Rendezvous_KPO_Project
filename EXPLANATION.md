# Пояснения к лабораторной работе №5

> Актуальное описание процессов (ветки, защита `main`, релизы, пайплайны, метрики
> по этапам) находится в [LAB5_REPORT.md](./LAB5_REPORT.md). Этот документ
> объясняет архитектуру слоёв, назначение файлов и команды запуска.

## 1. Что реализовано

В диаграммах из `KPO_lab4.vpp` система Rendezvous предназначена для организации мероприятий. На диаграмме вариантов использования есть организатор, авторизованный и неавторизованный пользователь. На компонентной диаграмме показаны React-приложение, FastAPI API, контроллеры, сервисы, модели, репозитории и PostgreSQL.

В этой лабораторной создан начальный репозиторий и настроены процессы управления исходным кодом. В проекте есть два согласованных слоя: TypeScript-доменный пример и FastAPI-каркас. Python-часть отражает компоненты `Controllers`, `Services`, `Models` и `Repos` с диаграммы. Класс `EventService` поддерживает:

- создание мероприятия организатором;
- публикацию мероприятия;
- регистрацию пользователя;
- проверку вместимости и повторной регистрации;
- отмену мероприятия;
- получение опубликованных мероприятий.

FastAPI HTTP API уже добавлен, но PostgreSQL и React-интерфейс пока не подключены. Репозиторий пока хранит данные в памяти процесса, поэтому данные исчезают после перезапуска.

## 2. Структура FastAPI

Правильное направление зависимостей показано ниже:

```text
HTTP request
    ↓
Controllers (FastAPI routers)
    ↓
Services (business rules)
    ↓
Repositories (data access abstraction)
    ↓
PostgreSQL adapter
```

Контроллер не должен содержать бизнес-правила и SQL. Сервис не должен знать о FastAPI и HTTP-кодах. Репозиторий отвечает только за чтение и запись данных. Такая структура соответствует вашей компонентной диаграмме.

```text
backend/
├── pyproject.toml
├── app/
│   ├── main.py
│   ├── api/controllers/events.py
│   ├── models/event.py
│   ├── schemas/event.py
│   ├── repositories/event_repository.py
│   └── services/event_service.py
└── tests/test_events_api.py
```

- `backend/app/main.py` — создает FastAPI-приложение, подключает роутер и endpoint `/health`.
- `backend/app/api/controllers/events.py` — HTTP-контроллеры: `POST /api/events`, `GET /api/events`, публикация и регистрация. `APIRouter` — аналог Controllers из диаграммы.
- `backend/app/services/event_service.py` — правила предметной области: будущая дата, права организатора, публикация, отмена, лимит и дубликаты участников.
- `backend/app/models/event.py` — внутренний объект домена `Event` и перечисление `EventStatus`. Это не HTTP-схема и не SQL-запрос.
- `backend/app/schemas/event.py` — Pydantic-модели входных и выходных данных. `Field` проверяет длину строк и положительную вместимость.
- `backend/app/repositories/event_repository.py` — контракт `EventRepository` и временная реализация `InMemoryEventRepository`. Позже сюда добавляется `PostgresEventRepository` с SQLAlchemy/asyncpg, не меняя сервис.
- `backend/tests/test_events_api.py` — интеграционные тесты HTTP API через `TestClient`.
- `backend/pyproject.toml` — зависимости FastAPI, Uvicorn, Pydantic и инструменты тестирования/линтинга Ruff.

### Примеры классов по слоям

**Model:**

```python
@dataclass
class Event:
    organizer_id: str
    title: str
    starts_at: datetime
    capacity: int
    status: EventStatus = EventStatus.DRAFT
```

**Repository:**

```python
class EventRepository(Protocol):
    def add(self, event: Event) -> Event: ...
    def get(self, event_id: UUID) -> Event | None: ...
    def save(self, event: Event) -> Event: ...
```

**Service:**

```python
class EventService:
    def __init__(self, repository: EventRepository) -> None:
        self._repository = repository

    def publish(self, event_id: UUID, organizer_id: str) -> Event:
        event = self._get(event_id)
        self._check_organizer(event, organizer_id)
        event.status = EventStatus.PUBLISHED
        return self._repository.save(event)
```

**Controller:**

```python
@router.post("/{event_id}/publish", response_model=EventResponse)
def publish_event(
    event_id: UUID,
    organizer_id: Annotated[str, Header(...)],
    service: Annotated[EventService, Depends(get_event_service)],
) -> Event:
    return service.publish(event_id, organizer_id)
```

В production-версии обработку доменных исключений лучше вынести в глобальные FastAPI exception handlers, а создание репозитория — в отдельный `dependencies.py`. Для учебного начального проекта текущая реализация оставлена компактной и явно показывает связи компонентов.

## 3. Почему сначала не было Python-файлов

В диаграммах действительно указан компонент `FastAPI App`, то есть целевая архитектура предполагает Python-бэкенд. Первоначально был создан только TypeScript-доменный каркас, потому что в задании лабораторной работы №5 требуется прежде всего настроить репозиторий, правила коммитов, статический анализ, тесты, сборку, CI/CD и метрики. Теперь Python-часть добавлена в `backend/`:

1. TypeScript позволяет сразу проверять типы и собирать проект командой `tsc`.
2. Для него удобно подключаются ESLint, Prettier, Vitest и GitHub Actions.
3. Доменная логика не зависит от языка API или базы данных.
4. TypeScript-слой сохранен как исходный пример доменной логики, а FastAPI-слой теперь предоставляет HTTP API.

## 4. Назначение каждого файла

### Документация и исходные требования

- `README.md` — короткая инструкция для разработчика: назначение проекта, быстрый старт и ссылка на этот документ.
- `EXPLANATION.md` — подробное объяснение выполненной лабораторной работы, всех настроек и команд.
- `task.md` — исходное задание лабораторной работы №5; файл оставлен в репозитории как исходный документ.

### Исходный код и тесты

- `src/domain/events.ts` — основной доменный модуль. В нем находятся `EventStatus`, интерфейсы входных данных и мероприятия, а также `EventService`. `Map` временно используется как in-memory хранилище, чтобы не добавлять базу данных на этапе каркаса.
- `src/domain/events.test.ts` — модульные тесты. Проверяются успешная публикация, регистрация, права организатора, лимит участников, отмена, дубликаты и некорректные данные.
- `backend/` — Python/FastAPI backend, соответствующий компонентной диаграмме.
- `scripts/collect-metrics.mjs` — Node.js-скрипт сбора метрик. Он считает исходные файлы, непустые строки, приблизительную цикломатическую сложность, тестовые файлы, ошибки и предупреждения ESLint, покрытие строк и количество Git-коммитов. Результат записывается в `reports/metrics.json`.

### Описание проекта и зависимостей

- `package.json` — паспорт Node.js-проекта.
  - `name` — имя пакета.
  - `version` — текущая версия для релизов.
  - `private: true` — запрет случайной публикации в npm.
  - `type: module` — использование современного ESM-синтаксиса.
  - `engines.node` — требование Node.js версии 20 или новее.
  - `scripts` — стандартные команды проекта.
  - `devDependencies` — инструменты разработки, а не рабочие зависимости приложения.
- `package-lock.json` — зафиксированные точные версии всех зависимостей. Благодаря ему `npm ci` в CI устанавливает одинаковое окружение.
- `.npmrc` — `engine-strict=true` заставляет npm проверять требование версии Node.js.
- `tsconfig.json` — настройки TypeScript:
  - `target: ES2022` — версия JavaScript на выходе;
  - `module` и `moduleResolution: NodeNext` — совместимость с ESM и Node.js;
  - `rootDir: src` — каталог исходников;
  - `outDir: dist` — каталог скомпилированного JavaScript;
  - `strict: true` — строгая проверка типов;
  - `noUncheckedIndexedAccess` — учет возможного отсутствия элемента при обращении по индексу;
  - `noImplicitOverride` — явное указание переопределения методов;
  - `esModuleInterop` — совместимость импортов CommonJS и ESM;
  - `forceConsistentCasingInFileNames` — одинаковый регистр имен файлов на Windows и Linux;
  - `skipLibCheck` — пропуск проверки типов внутри сторонних деклараций;
  - `include: ["src"]` — компилируется только исходный код приложения.

### Качество кода и тестирование

- `eslint.config.js` — конфигурация ESLint 9. Подключает стандартные правила JavaScript и TypeScript, отключает конфликтующие с Prettier правила и разрешает системные глобальные объекты Node.js (`console`, `module`, `crypto`). Каталоги сборки, покрытия и отчетов исключены.
- `.prettierrc` — стиль форматирования: точка с запятой, двойные кавычки, отсутствие завершающих запятых и ширина строки 100 символов.
- `.prettierignore` — файлы, которые не форматируются; `task.md` оставлен без автоматического изменения как исходный документ задания.
- `vitest.config.ts` — настройки Vitest:
  - `provider: v8` — сбор покрытия встроенным механизмом Node.js;
  - `reporter` — текстовый, JSON и HTML-отчеты;
  - `include` — покрывается код из `src`;
  - `exclude` — тестовые файлы не считаются продуктивным кодом;
  - `thresholds` — минимальные пороги качества: 80% строк, функций и выражений, 70% ветвлений.

### Git и проверка коммитов

- `.gitignore` — исключает `node_modules`, `dist`, `coverage`, `reports`, `.env` и системные файлы из Git.
- `.husky/commit-msg` — Git hook, запускающий Commitlint перед созданием коммита.
- `commitlint.config.cjs` — подключает правила Conventional Commits.

Примеры правильных сообщений:

```text
feat(events): add event registration
test(events): cover capacity limit
ci: publish quality reports
```

### GitHub и CI/CD

- `.github/pull_request_template.md` — шаблон pull request с описанием, чек-листом тестов и проверок.
- `.github/workflows/ci.yml` — GitHub Actions:
  - `on.push` запускает workflow при push в любую ветку;
  - `on.pull_request` запускает его для каждого pull request;
  - `permissions.contents: read` дает минимально необходимые права job качества;
  - `actions/checkout` получает код;
  - `setup-node` устанавливает Node.js 20 и включает npm-кэш;
  - `npm ci` ставит зависимости по lock-файлу;
  - `lint:report` проверяет ESLint и создает JSON-отчет;
  - `format:check` проверяет форматирование;
  - `test:coverage` запускает тесты и проверяет пороги покрытия;
  - `build` проверяет компиляцию;
  - `metrics` создает отчет метрик;
  - `upload-artifact` сохраняет `coverage`, `reports` и `dist`;
  - job `release` запускается только после `quality` на ветке `main` и создает отдельный артефакт сборки.

## 5. Управление исходным кодом

Используется GitHub Flow: `main` содержит стабильное состояние, работа ведется в коротких ветках `feature/*`, `fix/*` или `ci/*`. В GitHub для `main` нужно включить branch protection: обязательный pull request, ревью, успешная проверка `quality` и запрет force-push.

```bash
git switch -c feature/event-registration
git add .
git commit -m "feat(events): add event registration"
git push -u origin feature/event-registration
```

Для релиза:

```bash
git switch main
git pull
git tag -a v0.1.0 -m "Release v0.1.0"
git push origin v0.1.0
```

## 6. Как установить и запускать проект

### Требования

Нужны Node.js 20 или новее и npm. Проверка:

```bash
node --version
npm --version
```

### Установка

Из корневой папки проекта выполнить:

```bash
npm install
```

Команда устанавливает зависимости и активирует Husky. Для CI используется эквивалентная команда `npm ci`.

### Проверка проекта

```bash
npm run lint
npm run format:check
npm test
npm run test:coverage
npm run build
npm run metrics
```

После `npm run build` скомпилированные файлы находятся в `dist/`. После тестов создается каталог `coverage/`, а после `npm run metrics` — `reports/metrics.json`.

### Запуск FastAPI

Из корневой папки:

```bash
cd backend
py -m venv .venv
.venv\Scripts\activate
py -m pip install -e ".[dev]"
uvicorn app.main:app --reload
```

После запуска:

- документация Swagger: `http://127.0.0.1:8000/docs`;
- проверка сервера: `http://127.0.0.1:8000/health`;
- список опубликованных мероприятий: `GET http://127.0.0.1:8000/api/events`.

В отдельном окне терминала backend проверяется так:

```bash
cd backend
ruff check app tests
pytest --cov=app --cov-report=term-missing
```

FastAPI сейчас использует `InMemoryEventRepository`, поэтому созданные события исчезают после остановки процесса. Для production-версии вместо него нужен `PostgresEventRepository`, SQLAlchemy-модели, миграции Alembic и переменная окружения с URL базы данных.

## 7. Метрики

`npm run metrics` (`scripts/collect-metrics.mjs`) собирает 13 метрик из готовых
отчётов линтеров, тестов и Git:

1. ошибки и предупреждения ESLint;
2. нарушения Ruff;
3. плотность дефектов на 1000 строк;
4. цикломатическая сложность (Radon для Python, эвристика для TypeScript);
5. покрытие строк;
6. покрытие ветвлений;
7. количество пройденных и упавших тестов;
8. время выполнения тестов;
9. частота коммитов;
10. средний и максимальный размер коммита;
11. среднее время жизни ветки;
12. активность pull request (GitHub API);
13. длительность и стабильность пайплайна.

Результаты: `reports/metrics.json` (текущий снимок), `reports/metrics-history.json`
(история по этапам), `docs/metrics/*.json` (снимки этапов в репозитории).
Markdown-таблица печатается командой `npm run metrics:summary` и попадает в job
summary GitHub Actions. Подробные определения, формулы и динамика по этапам —
в `LAB5_REPORT.md`, раздел 7.
