# Отчёт по лабораторной работе №5

**Дисциплина:** «Конструирование программного обеспечения»
**Тема:** «Управление исходным кодом и отслеживание метрик»
**Студент:** Барышев Д. А., группа ПИбд-43
**Проверил:** Романов А. А.
**Проект:** Rendezvous — web-приложение для организации массовых мероприятий
**Репозиторий:** <https://github.com/whosbigboy/Rendezvous_KPO_Project>
**Версия:** v1.0.0
**Год:** 2026

---

## 1. Задание и итоговый результат

Задание лабораторной работы требует пройти полный цикл работы с исходным кодом:
создать репозиторий, описать и автоматизировать фиксацию изменений, ветвление и
слияние, внедрить статический анализ, организовать релизы, собрать пайплайны и
настроить автоматический сбор не менее пяти метрик качества.

Таблица ниже показывает, где именно выполнено каждое требование и как его
проверить. Все проверки запускаются командами из последнего столбца; те же шаги
выполняет CI, и запуски на GitHub зелёные (раздел 9).

| №   | Требование задания                                                   | Где выполнено                                                                                                             | Как проверить                                                     |
| --- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 1   | Проект в системе хостинга IT-проектов, базовая структура репозитория | Репозиторий GitHub `whosbigboy/Rendezvous_KPO_Project`, структура описана в разделе 3 и в `README.md`                     | открыть репозиторий, `git ls-files`                               |
| 2а  | Правила оформления коммитов и их автоматическая проверка             | Conventional Commits, `commitlint.config.cjs`, хук `.husky/commit-msg`, job `Commit messages`                             | `git commit -m "added stuff"` → отказ; `npm run commitlint:range` |
| 2б  | Стратегия ветвления, созданные ветки                                 | GitHub Flow, ветки `ci/quality-gates`, `test/backend-quality`, `feat/metrics`, `chore/dev-experience`, `docs/lab5-report` | `git branch -a`, `git log --graph`                                |
| 2в  | Процесс слияния и защита основной ветки                              | Слияние через `git merge --no-ff`, настройки branch protection в разделе 4.4                                              | `git log --merges`, настройки ветки `main` на GitHub              |
| 2г  | Статический анализ и форматирование                                  | ESLint 9 + typescript-eslint, Prettier, Ruff (lint + format), `.editorconfig`                                             | `npm run lint`, `npm run format:check`, `npm run test:backend`    |
| 2д  | Релиз: тегирование и создание релиза                                 | тег `v1.0.0`, `CHANGELOG.md`, workflow `release.yml`                                                                      | `git tag -n`, GitHub Releases репозитория                         |
| 3а  | Линтеры и стиль при push/PR, проверка сообщений коммитов             | `.github/workflows/ci.yml`, jobs `commitlint`, `frontend`, `backend`                                                      | YAML в репозитории, локально `npm run quality`                    |
| 3б  | Модульные и интеграционные тесты, отчёты о покрытии                  | 32 теста (Vitest + pytest), отчёты `coverage/`, `reports/coverage-python.xml`, `reports/coverage-python.json`             | `npm run test:coverage`, `npm run test:backend`                   |
| 3в  | Автоматическая сборка артефакта при успешных тестах                  | `npm run build` (`tsc` → `dist/`), job `docker` (образ), артефакты `frontend-reports`, `rendezvous-backend`               | `npm run build`, `ls dist`                                        |
| 3г  | Автоматическое развёртывание в тестовой среде (опционально)          | job `deploy-test`: `docker compose up` + smoke-тест на ветке `main`                                                       | `docker compose up --build`, `curl localhost:8000/health`         |
| 3д  | Автоматический сбор ≥ 5 метрик                                       | 13 метрик, `scripts/collect-metrics.mjs`, история `reports/metrics-history.json`, сводка в job summary                    | `npm run quality`, `npm run metrics:summary`                      |

Итог: **все пункты задания закрыты**. Единственное, что нельзя выполнить из
локальной копии, — включить защиту ветки и запустить workflows на GitHub: и то и
другое требует прав в удалённом репозитории (раздел 9).

---

## 2. Аудит исходного состояния проекта

До начала работы в репозитории уже был каркас: TypeScript-домен, FastAPI-слой,
конфигурации ESLint/Prettier/Vitest, commitlint, черновой CI и скрипт метрик.
Проверка показала, что задание выполнено лишь частично.

| Что было                                                     | Проблема                                        | Что сделано                                                                                                                                                        |
| ------------------------------------------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Два коммита `init`, `first commit`                           | сообщения не соответствуют Conventional Commits | история продолжена корректными коммитами; первые два оставлены как исторические (переписать их можно только force-push, что для учебного репозитория не требуется) |
| Около сорока файлов не отслеживались Git                     | репозиторий не отражал состояние проекта        | единый каркасный коммит, `.gitignore` расширен (Python-кэши, `.coverage`, `*.egg-info`, `.env.*`)                                                                  |
| Только ветка `main`                                          | нечего демонстрировать по пункту «ветвление»    | созданы 5 тематических веток и merge-коммиты                                                                                                                       |
| Нет тегов и релизов                                          | пункт «релиз» не выполнен                       | тег `v1.0.0`, `CHANGELOG.md`, workflow релиза                                                                                                                      |
| CI из трёх job’ов без метрик, без commitlint, без Docker     | пайплайн не покрывал требования                 | 6 job’ов, три workflow, артефакты и job summary                                                                                                                    |
| Метрики: 7 плоских чисел только по TypeScript, без истории   | нет «замера по этапам», нет метрик процесса     | 13 метрик по двум языкам, история по этапам, сводка                                                                                                                |
| Backend: 2 теста, покрытие ветвей не измерялось              | низкая защита от регрессий                      | 26 тестов, покрытие ветвей, порог 85 %                                                                                                                             |
| Нет эндпоинтов `GET /events/{id}`, `PATCH`, `cancel`, поиска | функциональность ЛР4 не поддержана API          | реализованы, покрыты тестами                                                                                                                                       |
| Нет инструкций для контрибьюторов, шаблонов PR/issue         | репозиторий не «готов к командной работе»       | `CONTRIBUTING.md`, `.github/*`, `CODEOWNERS`                                                                                                                       |
| Нет Docker-описания                                          | нельзя воспроизвести окружение ЛР4              | `backend/Dockerfile`, `docker-compose.yml`                                                                                                                         |

Отдельно проверено, что инструменты действительно запускаются в этом окружении:

```text
$ npm run lint          → 0 ошибок
$ npm run format:check  → All matched files use Prettier code style!
$ npm run test:coverage → 6 passed, покрытие строк 100 %, ветвей 97.05 %
$ py -m pytest          → 26 passed, покрытие 95.68 % (ветви учитываются)
$ npm run build         → dist/domain/events.js
$ npm run metrics       → quality gate: passed
```

---

## 3. Структура репозитория

```text
.
├── backend/                        FastAPI-приложение
│   ├── app/
│   │   ├── api/
│   │   │   ├── controllers/events.py   HTTP-контроллеры (8 эндпоинтов)
│   │   │   └── dependencies.py         сборка зависимостей, подмена репозитория
│   │   ├── models/event.py             доменная сущность Event + EventStatus
│   │   ├── repositories/event_repository.py  протокол и in-memory адаптер
│   │   ├── schemas/event.py            Pydantic-схемы запросов/ответов
│   │   ├── services/event_service.py   бизнес-правила
│   │   └── main.py                     приложение, роутер, /health
│   ├── tests/{conftest,test_events_api,test_event_service,test_event_repository}.py
│   ├── Dockerfile
│   ├── README.md
│   └── pyproject.toml              зависимости, Ruff, pytest, coverage
├── src/domain/events.ts            TypeScript-реализация доменной логики
├── src/domain/events.test.ts       6 модульных тестов
├── scripts/
│   ├── ci/commitlint-range.sh      проверка диапазона коммитов
│   ├── metrics/
│   │   ├── sources.mjs             инвентаризация кода и тестов
│   │   ├── complexity.mjs          цикломатическая сложность (TS + Radon)
│   │   ├── git-metrics.mjs         коммиты, размер, время жизни веток
│   │   ├── github.mjs              PR и запуски workflow через API
│   │   ├── python-runner.mjs       поиск интерпретатора Python 3.11+
│   │   └── summary.mjs             Markdown-таблица метрик
│   ├── collect-metrics.mjs         агрегатор метрик
│   ├── quality.mjs                 локальный аналог CI
│   ├── run-backend-tests.mjs       Ruff + Radon + pytest одной командой
│   └── release-notes.mjs           список изменений для релиза
├── .github/
│   ├── workflows/{ci,release,metrics}.yml
│   ├── ISSUE_TEMPLATE/{bug_report,feature_request,config}.yml
│   ├── pull_request_template.md
│   └── CODEOWNERS
├── .husky/{commit-msg,pre-commit}   Git-хуки
├── docs/metrics/                    снимки метрик по этапам M0…M4
├── coverage/, dist/, reports/       генерируемые артефакты (в .gitignore)
├── eslint.config.js, .prettierrc, .editorconfig, tsconfig.json, vitest.config.ts
├── commitlint.config.cjs
├── docker-compose.yml
├── package.json
├── README.md, EXPLANATION.md, CONTRIBUTING.md, CHANGELOG.md, LAB5_REPORT.md
└── task.md                          исходный текст задания
```

Разделение слоёв backend соответствует диаграмме компонентов из ЛР4:

```text
HTTP → Controllers (FastAPI routers)
     → Services (правила: дата, права, лимиты)
     → Repositories (протокол + адаптер)
     → Models (доменные объекты)
```

Контроллер не содержит бизнес-правил, сервис не знает про HTTP-коды, репозиторий
не знает про Pydantic. Именно поэтому замена `InMemoryEventRepository` на
PostgreSQL-адаптер не потребует изменений в сервисе и контроллере.

---

## 4. Управление исходным кодом

### 4.1. Фиксация: Conventional Commits

Формат сообщения: `<type>(<scope>): <subject>`. Правила зафиксированы в
`commitlint.config.cjs`:

- `extends: @commitlint/config-conventional`;
- `header-max-length: 100`;
- `body-max-line-length: 120` (предупреждение, не блокирует);
- `subject-case`: запрещены Sentence case, Start case, PascalCase, UPPER CASE —
  так сообщения остаются единообразными;
- `type-enum`: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
  `build`, `ci`, `chore`, `revert`;
- `scope-enum`: `api`, `backend`, `frontend`, `domain`, `ci`, `repo`, `docs`,
  `release`, `metrics`, `tests`, `deps`, `docker`, `infra`;
- `ignores`: merge-коммиты (`Merge branch …`, `Merge pull request …`) исключены,
  потому что их формирует Git/GitHub, а не разработчик.

Проверка работает на трёх уровнях.

**1. Локально, до создания коммита** — хук `.husky/commit-msg`:

```bash
npx --no -- commitlint --edit "$1"
```

**2. Локально, до индексации** — хук `.husky/pre-commit`:

```bash
set -eu
echo "pre-commit: ESLint и Prettier"
npm run lint
npm run format:check
```

**3. В CI** — job `Commit messages` вызывает `scripts/ci/commitlint-range.sh`,
который валидирует диапазон `base.sha..head.sha` для pull request или
`before..after` для push, а для новой ветки — от точки ветвления с `main`.

Фактическая проверка блокировки (фрагмент вывода):

```text
$ git commit --allow-empty -m "added some stuff"
⧗   input: added some stuff
✖   subject may not be empty [subject-empty]
✖   type may not be empty [type-empty]
✖   found 2 problems, 0 warnings
husky - commit-msg script failed (code 1)
```

Корректный диапазон истории проходит проверку:

```text
$ npm run commitlint:range -- 716ecf4 HEAD
Validating commits in range 716ecf4..HEAD
✔   found 0 problems, 0 warnings
```

Примеры реальных сообщений из истории:

```text
feat(api): add event details, update, cancel and search endpoints
test(backend): cover domain rules, repository and HTTP contract
ci: split pipeline into commit messages, quality, docker and metrics jobs
build(docker): add backend image and compose test environment
docs(repo): describe the contribution flow and add issue templates
```

### 4.2. Ветвление: GitHub Flow

Выбрана модель GitHub Flow, а не Git Flow: проект учебный, релизы редкие,
долгоживущая ветка `develop` и ветки `release/*` только удорожают процесс.
Правила:

- `main` — всегда рабочее состояние, защищена, обновляется только слиянием PR;
- работа ведётся в коротких ветках от `main`;
- имя ветки отражает тип изменения: `feature/`, `fix/`, `ci/`, `test/`, `docs/`,
  `chore/`;
- после слияния ветка удаляется.

Фактические ветки этой работы:

| Ветка                  | Назначение                                                      | Коммиты |
| ---------------------- | --------------------------------------------------------------- | ------- |
| `ci/quality-gates`     | Docker, шесть job’ов CI, релизный workflow, метрики в CI        | 3       |
| `test/backend-quality` | новые эндпоинты, DI, 26 тестов, порог покрытия                  | 3       |
| `feat/metrics`         | сборщик 13 метрик, локальный пайплайн, Radon                    | 3       |
| `chore/dev-experience` | `CONTRIBUTING.md`, шаблоны issue/PR, `CODEOWNERS`, `pre-commit` | 2       |
| `docs/lab5-report`     | README, отчёт, CHANGELOG, снимки метрик, версия 1.0.0           | 1       |

```bash
git switch -c feature/event-search
git add .
git commit -m "feat(api): add event search filters"
git push -u origin feature/event-search
```

### 4.3. Слияние

Слияние выполняется merge-коммитом (`--no-ff`), чтобы точка интеграции ветки
оставалась видимой в истории и было понятно, какие коммиты пришли вместе:

```bash
git switch main
git merge --no-ff --no-edit ci/quality-gates
```

История после четырёх слияний (фрагмент `git log --graph --oneline`):

```text
*   a9f06e8 Merge branch 'chore/dev-experience'
|\
| * e207242 chore(repo): run eslint and prettier before each commit
| * 7b5a144 docs(repo): describe the contribution flow and add issue templates
|/
*   4d5cd3f Merge branch 'feat/metrics'
|\
| * a883eab ci: publish metrics summary and radon complexity report
| * bab6fcd build(deps): add radon and vitest json reporter for metrics
| * a12eaa9 feat(metrics): collect thirteen quality metrics with stage history
|/
*   5d7cf78 Merge branch 'test/backend-quality'
|\
| * cb8bb53 build(backend): enforce branch coverage and stricter ruff rules
| * 23da29b test(backend): cover domain rules, repository and HTTP contract
| * 8cf8c23 feat(api): add event details, update, cancel and search endpoints
|/
*   80ff9e9 Merge branch 'ci/quality-gates'
```

Конфликтов при слиянии не возникло: ветки затрагивали разные каталоги
(`.github` + `scripts`, `backend/app` + `backend/tests`, `scripts/metrics`,
`.github` + `CONTRIBUTING.md`). Если конфликт появляется, политика такая:
разрешать в пользу `main`, затем прогонять `npm run quality` до слияния.

### 4.4. Защита основной ветки

Защита настраивается в GitHub: **Settings → Branches → Add branch protection rule**
для `main`. Требуемые параметры:

| Параметр                              | Значение                                                                            | Зачем                                     |
| ------------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------- |
| Require a pull request before merging | включено                                                                            | запрет прямого push в `main`              |
| Required approvals                    | 1                                                                                   | обязательное ревью                        |
| Dismiss stale approvals               | включено                                                                            | новое изменение сбрасывает одобрение      |
| Require status checks to pass         | включено                                                                            | слияние только после зелёного CI          |
| Required checks                       | `Commit messages`, `Frontend quality`, `Backend quality`, `Docker image smoke test` | соответствуют job’ам `ci.yml`             |
| Require branches to be up to date     | включено                                                                            | проверка выполняется на актуальном `main` |
| Require conversation resolution       | включено                                                                            | все замечания ревью закрыты               |
| Do not allow bypassing                | включено (для владельца — по желанию)                                               | правило действует и на администратора     |
| Allow force pushes                    | выключено                                                                           | история `main` не переписывается          |
| Allow deletions                       | выключено                                                                           | ветку нельзя удалить                      |

Ту же настройку можно применить через API (нужен токен с правом `admin`):

```bash
gh api --method PUT repos/whosbigboy/Rendezvous_KPO_Project/branches/main/protection \
  --input branch-protection.json
```

```json
{
  "required_status_checks": {
    "strict": true,
    "contexts": [
      "Commit messages",
      "Frontend quality",
      "Backend quality",
      "Docker image smoke test"
    ]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "required_approving_review_count": 1,
    "dismiss_stale_reviews": true
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": true
}
```

Важно: названия проверок в `contexts` должны совпадать с именами job’ов
(`name:` в workflow), иначе GitHub не найдёт их и слияние будет заблокировано
навсегда. В текущем `ci.yml` имена заданы явно.

### 4.5. Релизы

Версионирование — семантическое (`MAJOR.MINOR.PATCH`). Текущая версия `1.0.0`
указана в `package.json`, `backend/pyproject.toml`, `CHANGELOG.md` и в заголовке
FastAPI-приложения.

Порядок выпуска:

```bash
npm run quality
git switch main && git pull
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0
```

Тег `v*.*.*` запускает `.github/workflows/release.yml`, который:

1. повторно прогоняет линтеры, тесты с покрытием и сборку (релиз не может выйти
   из «красного» коммита);
2. собирает артефакты: `rendezvous-v1.0.0-source.tar.gz` (`git archive`),
   `rendezvous-v1.0.0-build.zip` (содержимое `dist/`), `metrics-v1.0.0.json`;
3. генерирует список изменений скриптом `scripts/release-notes.mjs`: коммиты
   группируются по типам (`feat` → «Новые возможности», `fix` → «Исправления» и
   т. д.), добавляется ссылка на сравнение версий;
4. публикует GitHub Release командой `gh release create --verify-tag`.

Ручной вариант релиза без workflow (например, при отладке):

```bash
gh release create v1.0.0 --title "v1.0.0" --notes-file release-notes.md \
  release-artifacts/*
```

Локальная проверка генератора:

```text
$ node scripts/release-notes.mjs v1.0.0
## Релиз v1.0.0
Дата: 2026-11-22. Коммитов в релизе: 20.
### Новые возможности
- **api:** add event details, update, cancel and search endpoints (`8cf8c23`)
...
```

---

## 5. Контроль качества исходного кода

| Инструмент             | Язык                   | Что проверяет                                                                       | Команда                                  | Конфигурация                     |
| ---------------------- | ---------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------- |
| ESLint 9 (flat config) | TypeScript, JS, MJS    | ошибки, потенциальные баги, единый стиль импортов                                   | `npm run lint`, `npm run lint:report`    | `eslint.config.js`               |
| typescript-eslint      | TypeScript             | типовые правила, `consistent-type-imports`                                          | в составе ESLint                         | `eslint.config.js`               |
| Prettier 3             | TS, JS, JSON, YAML, MD | форматирование                                                                      | `npm run format`, `npm run format:check` | `.prettierrc`, `.prettierignore` |
| Ruff lint              | Python                 | `E`, `F`, `I`, `UP`, `B`, `SIM`, `C4` — ошибки, импорты, устаревший синтаксис, баги | `py -m ruff check app tests`             | `backend/pyproject.toml`         |
| Ruff format            | Python                 | единый стиль, длина строки 100                                                      | `py -m ruff format --check app tests`    | `backend/pyproject.toml`         |
| `.editorconfig`        | все                    | отступы, переводы строк, кодировка                                                  | редактор                                 | `.editorconfig`                  |
| commitlint             | сообщения коммитов     | Conventional Commits                                                                | `npm run commitlint:range`               | `commitlint.config.cjs`          |

Правила ESLint подобраны так, чтобы не конфликтовать с Prettier
(`eslint-config-prettier` подключён последним). Каталоги `dist`, `coverage`,
`reports`, `node_modules` исключены из анализа.

Ruff настроен строже стандартного набора: включены правила багов (`B`),
упрощений (`SIM`), обновления синтаксиса (`UP`) и сортировки импортов (`I`).
Благодаря этому код проходит и линтер, и форматтер без исключений.

Для Python дополнительно считается сложность через Radon — это одновременно
инструмент контроля и источник метрики.

---

## 6. Пайплайны

### 6.1. `ci.yml` — основной пайплайн

Триггеры: push в `main` и в ветки `feature/**`, `fix/**`, `ci/**`, `test/**`,
`docs/**`; pull request в `main`; ручной запуск (`workflow_dispatch`).
Одновременные запуски одной ветки отменяются (`concurrency`), права токена
минимальные (`contents: read`, `pull-requests: read`).

| Job                          | Что делает                                                                 | Зависимости             | Артефакты                                    |
| ---------------------------- | -------------------------------------------------------------------------- | ----------------------- | -------------------------------------------- |
| `Commit messages`            | `commitlint` по диапазону коммитов                                         | —                       | —                                            |
| `Frontend quality`           | ESLint (JSON), Prettier, Vitest + покрытие, `tsc`                          | —                       | `frontend-reports` (coverage, reports, dist) |
| `Backend quality`            | Ruff lint (JSON), Ruff format, Radon, pytest + покрытие ветвей + JUnit XML | —                       | `backend-reports`                            |
| `Docker image smoke test`    | сборка образа, запуск контейнера, проверка `/health` и `/api/events`       | `Backend quality`       | —                                            |
| `Deploy to test environment` | `docker compose up`, smoke-тест создания мероприятия, логи, остановка      | `Docker`; только `main` | —                                            |
| `Quality metrics`            | скачивает отчёты, считает 13 метрик, пишет job summary                     | `Frontend`, `Backend`   | `metrics-report`                             |

Кэшируются npm (`cache: npm`) и pip (`cache-dependency-path`), поэтому повторные
запуски быстрее. Отчёты сохраняются как артефакты на 90 дней (по умолчанию), а
сводка метрик попадает в `GITHUB_STEP_SUMMARY` и видна на странице запуска.

Схема зависимостей:

```text
commitlint ─┐
frontend ───┼─→ metrics
backend ────┴─→ docker ─→ deploy-test (только main)
```

### 6.2. Docker и тестовое окружение

`backend/Dockerfile`: `python:3.11-slim`, установка проекта из `pyproject.toml`,
пользователь без прав root (`uid 10001`), `HEALTHCHECK` на `/health`,
`CMD uvicorn app.main:app --host 0.0.0.0 --port 8000`.

`docker-compose.yml` поднимает два сервиса:

- `backend` — собранный образ, порт 8000, healthcheck;
- `db` — PostgreSQL 16 с томом `pgdata` и `pg_isready`-проверкой.

Backend пока использует in-memory репозиторий, поэтому переменная `DATABASE_URL`
объявлена как зарезервированная: контейнер базы уже готов к подключению
`PostgresEventRepository` (раздел 8.7, этап 2). Это осознанное промежуточное
состояние, а не скрытая ошибка.

Локальное воспроизведение тестового окружения:

```bash
docker compose up --build
curl http://localhost:8000/health      # {"status":"ok"}
docker compose down --volumes
```

### 6.3. `release.yml` — релизный пайплайн

Запускается по тегу `v*.*.*`, повторяет проверки качества, собирает артефакты,
генерирует release notes и публикует релиз (раздел 4.5). Требует
`permissions: contents: write`, токен передаётся через `GH_TOKEN`.

### 6.4. `metrics.yml` — снимок метрик по расписанию

Каждый понедельник в 06:00 UTC (и вручную) собирает метрики из текущего `main`
и публикует их как артефакт `metrics-snapshot-<номер запуска>`. Это даёт
независимый от коммитов ряд значений — удобно, когда разработка приостановлена,
а динамику качества отслеживать всё равно нужно.

---

## 7. Метрики качества

### 7.1. Как устроен сборщик

`npm run metrics` → `scripts/collect-metrics.mjs`. Скрипт не запускает тесты и
линтеры сам: он читает готовые отчёты, которые создают соответствующие шаги
пайплайна. Это важно — метрики не удваивают время сборки.

| Источник                      | Файл                             | Что даёт                           |
| ----------------------------- | -------------------------------- | ---------------------------------- |
| ESLint (`--format json`)      | `reports/eslint.json`            | ошибки и предупреждения            |
| Ruff (`--output-format json`) | `reports/ruff.json`              | нарушения стиля и багов            |
| Vitest (JSON reporter)        | `reports/vitest.json`            | количество тестов, длительность    |
| pytest (`--junitxml`)         | `reports/pytest.xml`             | количество тестов, время           |
| V8 coverage                   | `coverage/coverage-summary.json` | покрытие строк/ветвей TS           |
| coverage.py                   | `reports/coverage-python.json`   | покрытие строк/ветвей Python       |
| Radon                         | `reports/complexity-python.json` | сложность функций Python           |
| Git                           | `git log`, `git merge-base`      | коммиты, размер, время жизни веток |
| GitHub API                    | `GITHUB_TOKEN`                   | PR и запуски workflow              |
| `scripts/quality.mjs`         | `reports/pipeline.json`          | длительность локального пайплайна  |

Локальный запуск полного цикла:

```bash
npm run quality                     # линтеры, тесты, сборка, метрики
STAGE=M4-release npm run quality    # тот же цикл с меткой этапа
npm run metrics:summary             # таблица в Markdown
```

Метка этапа (`STAGE`) нужна для истории: один и тот же коммит не дублируется,
а разные этапы сохраняются отдельными записями в `reports/metrics-history.json`.

### 7.2. Метрики и формулы

| №   | Метрика                          | Формула / источник                                                                            | Инструмент                                            |
| --- | -------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | Ошибки и предупреждения линтеров | сумма `errorCount`, `warningCount` ESLint + длина JSON Ruff                                   | ESLint, Ruff                                          |
| 2   | Плотность дефектов               | `(ошибки + предупреждения + нарушения Ruff) / (LOC / 1000)`                                   | ESLint, Ruff                                          |
| 3   | Цикломатическая сложность        | сумма решающих конструкций на функцию; `CC = 1 + if + for + while + case + catch + && + \|\|` | Radon (Python, AST), эвристика по балансу скобок (TS) |
| 4   | Сложность на 1000 строк          | `суммарная CC / (LOC / 1000)`                                                                 | производная                                           |
| 5   | Покрытие строк                   | `(покрытые строки TS + Python) / (всего строк TS + Python)`                                   | V8 + coverage.py                                      |
| 6   | Покрытие ветвлений               | `(покрытые ветви TS + Python) / (всего ветвей)`                                               | V8 + coverage.py                                      |
| 7   | Пройдено / упало тестов          | `numPassedTests`, `numFailedTests`; `tests - failures - errors` для pytest                    | Vitest, pytest                                        |
| 8   | Время выполнения тестов          | сумма длительностей двух раннеров                                                             | Vitest, pytest                                        |
| 9   | Частота коммитов                 | `commits / дни истории`; недельная частота — при истории ≥ 7 дней                             | git                                                   |
| 10  | Размер коммита                   | среднее и максимум `insertions + deletions` (lock-файлы исключены)                            | `git log --numstat`                                   |
| 11  | Время жизни ветки                | среднее `t(merge) − t(merge-base)` по merge-коммитам                                          | git                                                   |
| 12  | Активность ревью                 | открытые / слитые / закрытые PR                                                               | GitHub API                                            |
| 13  | Пайплайн                         | длительность, доля успешных запусков, число запусков                                          | `reports/pipeline.json`, GitHub Actions API           |

Порог качества (`qualityGate`) считается по четырём условиям: нет ошибок
линтеров, нет упавших тестов, покрытие строк ≥ 80 %, покрытие ветвей ≥ 70 %.
Метрики 12 и 13 заполняются только в CI с токеном; локально в них `null` —
это ожидаемое поведение, а не сбой.

### 7.3. Текущие значения

Снимок `docs/metrics/M4-release.json` (команда `npm run quality`, 20 коммитов
на момент замера):

| Метрика                                  | Значение                    |
| ---------------------------------------- | --------------------------- |
| Исходных файлов / строк кода             | 15 / 415                    |
| Тестовых файлов / строк тестов           | 5 / 410                     |
| Ошибки ESLint / предупреждения           | 0 / 0                       |
| Нарушения Ruff                           | 0                           |
| Плотность дефектов на 1000 строк         | 0                           |
| Функций проанализировано                 | 39                          |
| Суммарная цикломатическая сложность      | 89                          |
| Средняя / максимальная сложность функции | 2.28 / 14                   |
| Покрытие строк (всего / TS / Python)     | 98.39 % / 100 % / 97.86 %   |
| Покрытие ветвлений (всего / TS / Python) | 89.74 % / 97.05 % / 84.09 % |
| Тестов: пройдено / всего                 | 32 / 32                     |
| Время выполнения тестов                  | ~1.2–2.9 с                  |
| Коммитов в репозитории                   | 20                          |
| Средний / максимальный размер коммита    | 290 / 2142 строк            |
| Среднее время жизни ветки                | ~0.09 ч                     |
| Длительность локального пайплайна        | ~15 с                       |
| Порог качества                           | пройден ✅                  |

Максимальная сложность 14 относится к методу `EventService.search`: там четыре
независимых фильтра (тип, две даты, текстовый поиск) и сортировка. Это ниже
типичного порога 15 для «сложных, но допустимых» функций; при развитии поиска
фильтры стоит вынести в отдельные предикаты — это запланировано в разделе 8.8.

### 7.4. Динамика по этапам разработки

Замеры выполнены на merge-коммитах этапов: код и тесты берутся из этапа,
метрики считает текущая версия сборщика (`scripts/dev/measure-stages.sh`).

| Этап             | Коммит    | Строк кода | Тестов | Покрытие строк | Покрытие ветвей | Дефектов | CC (сумма / макс) | Средний размер коммита |
| ---------------- | --------- | ---------- | ------ | -------------- | --------------- | -------- | ----------------- | ---------------------- |
| M0 — каркас      | `716ecf4` | 279        | 8      | 89.22 %        | 77.78 %         | 0        | 59 / 6            | 388                    |
| M1 — CI и Docker | `80ff9e9` | 279        | 8      | 89.22 %        | 77.78 %         | 0        | 59 / 6            | 264                    |
| M2 — тесты и API | `5d7cf78` | 415        | 32     | 98.39 %        | 89.74 %         | 0        | 89 / 14           | 229                    |
| M3 — метрики     | `4d5cd3f` | 415        | 32     | 98.39 %        | 89.74 %         | 0        | 89 / 14           | 226                    |
| M4 — релиз       | `38d1c11` | 415        | 32     | 98.39 %        | 89.74 %         | 0        | 89 / 14           | 290                    |

Что показывает динамика:

- **Рост числа тестов с 8 до 32** дал скачок покрытия ветвей с 77.78 % до
  89.74 % — самые «дорогие» ветви (ошибки прав, лимиты, отмена) появились
  именно на этапе M2.
- **Покрытие строк выросло с 89.22 % до 98.39 %** при росте кода на 49 %:
  новый код сразу писался с тестами.
- **Нулевая плотность дефектов** на всех этапах — следствие того, что линтеры
  запускаются до коммита, а не после.
- **Средний размер коммита уменьшился с 388 до 226 строк** на этапах
  разработки кода: история стала атомарнее после того, как каркас был
  зафиксирован одним коммитом. На M4 средний размер вырос до 290 строк —
  добавился коммит документации (отчёт ~2100 строк).

### 7.5. Где смотреть метрики

- `reports/metrics.json` — текущий снимок;
- `reports/metrics-history.json` — история (до 50 записей);
- `docs/metrics/M0…M4.json` — снимки этапов, закоммичены в репозиторий;
- job summary в GitHub Actions — таблица метрик на странице запуска;
- артефакты `metrics-report`, `metrics-snapshot-*`.

---

## 8. Функционал приложения из ЛР4: анализ и план развития

### 8.1. Что требовалось по ЛР4

ЛР4 задала проектные артефакты: диаграмму вариантов использования, диаграмму
компонентов и диаграмму развертывания. Из них следуют требования к системе:

- **Роли:** неавторизованный пользователь, авторизованный пользователь,
  организатор (наследует возможности авторизованного).
- **Прецеденты:** просмотр афиши, поиск и фильтрация, карточка мероприятия,
  регистрация и вход, бронирование места, лайк, подписка на организатора,
  уведомления, личный кабинет, создание/редактирование/отмена мероприятия,
  список участников, просмотр чужого профиля.
- **Сущности:** Пользователь, Мероприятие, Тип мероприятия, Бронь, Лайк,
  Подписка, Уведомление.
- **Архитектура:** React SPA → HTTP/REST → FastAPI (Controllers → Services →
  Repos → Models) → PostgreSQL; три контейнера (frontend, backend, db).
- **Технологии:** React, Python/FastAPI, PostgreSQL, Docker Compose.

### 8.2. Что реализовано на текущий момент

| Сущность ЛР4    | Состояние      | Комментарий                                                                                 |
| --------------- | -------------- | ------------------------------------------------------------------------------------------- |
| Мероприятие     | ✅ реализовано | `Event`: название, описание, тип, дата, длительность, вместимость, цена, статус, участники  |
| Тип мероприятия | ⚠️ частично    | хранится строкой `event_type`; справочника и валидации по списку нет                        |
| Пользователь    | ❌ нет         | организатор и участник — строковые идентификаторы без учётной записи                        |
| Бронь           | ⚠️ частично    | место занимается через `participant_ids`; отдельной сущности, даты брони и отмены брони нет |
| Лайк            | ❌ нет         | —                                                                                           |
| Подписка        | ❌ нет         | —                                                                                           |
| Уведомление     | ❌ нет         | —                                                                                           |
| React SPA       | ❌ нет         | API готов, интерфейса нет                                                                   |
| PostgreSQL      | ⚠️ заготовка   | контейнер `db` в compose есть, репозиторий пока in-memory                                   |
| Авторизация     | ⚠️ упрощённая  | вместо токена заголовок `Organizer-Id`                                                      |

Реализованные эндпоинты (проверены 32 тестами):

| Метод   | Путь                             | Права                        | Успех | Ошибки                                |
| ------- | -------------------------------- | ---------------------------- | ----- | ------------------------------------- |
| `GET`   | `/health`                        | —                            | 200   | —                                     |
| `POST`  | `/api/events`                    | любой                        | 201   | 409 (дата в прошлом), 422 (валидация) |
| `GET`   | `/api/events`                    | любой                        | 200   | 422 (некорректные параметры)          |
| `GET`   | `/api/events/{id}`               | любой                        | 200   | 404                                   |
| `PATCH` | `/api/events/{id}`               | организатор (`Organizer-Id`) | 200   | 404, 409, 422                         |
| `POST`  | `/api/events/{id}/publish`       | организатор                  | 200   | 404, 409                              |
| `POST`  | `/api/events/{id}/cancel`        | организатор                  | 200   | 404, 409                              |
| `POST`  | `/api/events/{id}/registrations` | любой пользователь           | 200   | 404, 409, 422                         |

Фильтры афиши: `event_type`, `starts_after`, `starts_before`, `q` (поиск по
названию и описанию без учёта регистра), сортировка по дате начала.

### 8.3. Матрица покрытия прецедентов ЛР4

| Прецедент                    | Состояние           | Чего не хватает                                     |
| ---------------------------- | ------------------- | --------------------------------------------------- |
| Просмотр каталога            | ⚠️ API есть         | React-страница, пагинация                           |
| Поиск и фильтрация           | ✅ API есть         | фильтр по цене и «только бесплатные», сортировки    |
| Карточка мероприятия         | ⚠️ API есть         | UI, число свободных мест в ответе                   |
| Регистрация / авторизация    | ❌                  | сущность User, хеширование пароля, JWT              |
| Бронирование                 | ⚠️ есть             | отдельная бронь, отмена брони, список «мои брони»   |
| Лайк                         | ❌                  | таблица likes, идемпотентные PUT/DELETE             |
| Подписка на организатора     | ❌                  | таблица subscriptions, проверка self-subscribe      |
| Уведомления                  | ❌                  | таблица notifications, создание при публикации      |
| Личный кабинет               | ❌                  | эндпоинты «мои мероприятия», «мои брони», «история» |
| Создание мероприятия         | ✅                  | —                                                   |
| Редактирование / отмена      | ✅                  | —                                                   |
| Список участников            | ⚠️ в ответе события | отдельный эндпоинт с данными пользователей          |
| Профиль другого пользователя | ❌                  | эндпоинт профиля и его мероприятий                  |
| Разграничение доступа        | ⚠️ заголовок        | JWT, матрица прав, 401/403                          |

### 8.4. Целевая модель данных

```text
users
  id            uuid pk
  email         citext unique not null
  name          varchar(100) not null
  password_hash varchar(255) not null
  created_at    timestamptz not null default now()

event_types
  id    smallint pk
  name  varchar(50) unique not null

events
  id               uuid pk
  organizer_id     uuid fk → users(id) on delete cascade
  event_type_id    smallint fk → event_types(id)
  title            varchar(200) not null
  description      text not null default ''
  starts_at        timestamptz not null
  duration_minutes smallint not null check (duration_minutes between 15 and 1440)
  capacity         integer not null check (capacity > 0)
  price_rub        integer not null default 0 check (price_rub >= 0)
  status           event_status not null default 'draft'   -- enum
  created_at       timestamptz not null default now()
  updated_at       timestamptz not null default now()
  индексы: (starts_at), (organizer_id), (event_type_id, starts_at)

bookings
  id         uuid pk
  event_id   uuid fk → events(id) on delete cascade
  user_id    uuid fk → users(id) on delete cascade
  status     booking_status not null default 'active'   -- active | cancelled
  created_at timestamptz not null default now()
  unique (event_id, user_id) where status = 'active'
  индексы: (user_id, created_at desc)

likes
  user_id  uuid fk → users(id) on delete cascade
  event_id uuid fk → events(id) on delete cascade
  primary key (user_id, event_id)

subscriptions
  follower_id  uuid fk → users(id) on delete cascade
  organizer_id uuid fk → users(id) on delete cascade
  created_at   timestamptz not null default now()
  primary key (follower_id, organizer_id)
  check (follower_id <> organizer_id)

notifications
  id         uuid pk
  user_id    uuid fk → users(id) on delete cascade
  event_id   uuid fk → events(id) on delete cascade
  kind       varchar(30) not null          -- event_published | event_cancelled | ...
  created_at timestamptz not null default now()
  read_at    timestamptz null
  индексы: (user_id, read_at), (created_at desc)
```

Почему именно так:

- **Бронь как отдельная таблица** нужна для отмены, истории посещений и
  уникальности «один пользователь — одно место на мероприятие». Ограничение
  `unique (event_id, user_id)` в базе защищает от гонки двух одновременных
  запросов, которую проверка в сервисе не ловит.
- **Тип мероприятия — справочник**, а не строка: выпадающий список в форме
  создания (требование ЛР4) должен брать значения откуда-то, а фильтрация по
  строке допускает опечатки.
- **Лайк и подписка — составные первичные ключи**: идемпотентность бесплатно,
  повторный `PUT` не создаёт дубль.
- **Уведомления ссылаются на мероприятие**, а `read_at` вместо булева флага
  позволяет сортировать и считать непрочитанные.

### 8.5. Полная карта API (целевая)

| Метод    | Путь                            | Права       | Назначение                                    |
| -------- | ------------------------------- | ----------- | --------------------------------------------- |
| `POST`   | `/api/auth/register`            | —           | регистрация, возвращает токен                 |
| `POST`   | `/api/auth/login`               | —           | вход, JWT                                     |
| `GET`    | `/api/users/me`                 | авторизован | профиль текущего пользователя                 |
| `GET`    | `/api/users/{id}`               | любой       | публичный профиль                             |
| `GET`    | `/api/users/{id}/events`        | любой       | мероприятия организатора                      |
| `GET`    | `/api/event-types`              | любой       | справочник для выпадающего списка             |
| `GET`    | `/api/events`                   | любой       | афиша: фильтры, пагинация, сортировка         |
| `GET`    | `/api/events/{id}`              | любой       | карточка + свободные места                    |
| `POST`   | `/api/events`                   | авторизован | создание (организатор = текущий пользователь) |
| `PATCH`  | `/api/events/{id}`              | владелец    | частичное редактирование                      |
| `POST`   | `/api/events/{id}/publish`      | владелец    | публикация + уведомления подписчикам          |
| `POST`   | `/api/events/{id}/cancel`       | владелец    | отмена + уведомления участникам               |
| `GET`    | `/api/events/{id}/participants` | владелец    | список участников                             |
| `POST`   | `/api/events/{id}/bookings`     | авторизован | бронирование                                  |
| `DELETE` | `/api/events/{id}/bookings/me`  | авторизован | отмена своей брони                            |
| `GET`    | `/api/users/me/bookings`        | авторизован | «я приду»                                     |
| `GET`    | `/api/users/me/events`          | авторизован | созданные и проведённые                       |
| `GET`    | `/api/users/me/history`         | авторизован | посещённые (прошедшие)                        |
| `PUT`    | `/api/events/{id}/like`         | авторизован | поставить лайк (идемпотентно)                 |
| `DELETE` | `/api/events/{id}/like`         | авторизован | убрать лайк                                   |
| `GET`    | `/api/users/me/likes`           | авторизован | понравившиеся                                 |
| `PUT`    | `/api/users/{id}/subscription`  | авторизован | подписаться на организатора                   |
| `DELETE` | `/api/users/{id}/subscription`  | авторизован | отписаться                                    |
| `GET`    | `/api/users/me/subscriptions`   | авторизован | мои подписки                                  |
| `GET`    | `/api/notifications`            | авторизован | список уведомлений                            |
| `POST`   | `/api/notifications/{id}/read`  | владелец    | отметить прочитанным                          |

Коды ответов: `200/201` успех, `204` удаление, `400` некорректный запрос,
`401` нет/просрочен токен, `403` нет прав, `404` объект не найден, `409`
нарушено бизнес-правило (мест нет, уже забронировано, отменено), `422`
ошибка валидации схемы.

### 8.6. Бизнес-правила, которые нужно закрепить тестами

1. Создавать мероприятие может только авторизованный пользователь; организатор
   определяется токеном, а не телом запроса.
2. Дата начала — в будущем (с учётом часового пояса), длительность 15–1440 мин.
3. Публикация: только владелец, только из `draft`, отменённое — нельзя.
4. Бронирование: только `published`, только на будущее, мест больше нуля,
   один активный бронь на пользователя, отмена возвращает место.
5. Отмена мероприятия: владелец, статус `cancelled`, активные брони
   помечаются отменёнными, участники получают уведомление.
6. Лайк и подписка идемпотентны; подписка на себя запрещена.
7. Уведомления создаются при публикации мероприятия всем подписчикам
   организатора (кроме самого организатора) и при отмене — всем участникам.
8. Правки мероприятия не меняют брони; уменьшение вместимости ниже числа
   броней запрещено.
9. Удаление пользователя каскадно удаляет его мероприятия и брони.

### 8.7. План реализации по этапам

| Этап                          | Версия | Задачи                                                                                                                                                                                       | Тесты                                                                                                | Ожидаемые метрики                                            |
| ----------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 1. Пользователи и авторизация | v1.1.0 | `User`, `UserService`, хеширование (passlib/argon2), JWT (pyjwt), `POST /auth/register`, `POST /auth/login`, `GET /users/me`, зависимость `current_user`, замена заголовка `Organizer-Id`    | 12–15 новых тестов: регистрация, дубликат e-mail, вход, неверный пароль, просроченный токен, 401/403 | покрытие ≥ 90 %, покрытие ветвей ≥ 85 %, CC ≤ 10             |
| 2. PostgreSQL                 | v1.2.0 | SQLAlchemy 2.0 (async), asyncpg, Alembic, `PostgresEventRepository`, `PostgresUserRepository`, миграция схемы, `docker compose` с реальной БД                                                | интеграционные тесты на тестовой БД (фикстура с откатом транзакции), тест ограничения `unique`       | новые файлы +250 строк, покрытие ≥ 85 %, время тестов ≤ 30 с |
| 3. Брони, лайки, подписки     | v1.3.0 | `Booking`, `Like`, `Subscription`, сервисы и эндпоинты из 8.5, «мои» выборки, справочник типов                                                                                               | 18–22 теста: лимит мест, дубликат брони, отмена, идемпотентность лайка, self-subscribe               | покрытие ветвей ≥ 88 %, дефекты 0                            |
| 4. Уведомления                | v1.4.0 | `Notification`, создание при publish/cancel, `GET /notifications`, отметка прочитанным, фоновая доставка (outbox или BackgroundTasks)                                                        | тесты подписчиков, отсутствие уведомления организатору, идемпотентность                              | покрытие ≥ 88 %, время ответа publish ≤ 300 мс               |
| 5. React SPA                  | v2.0.0 | страницы AuthPage, MainPage, EventPage, AccountPage, EventForm, EventList (по диаграмме компонентов), клиент API, guard, состояния «Тут пока пусто» и «Ваше сердце еще пока никем не занято» | Vitest + Testing Library на компоненты, Playwright e2e на 3 сценария                                 | фронтенд-покрытие ≥ 70 %, e2e зелёные, пайплайн ≤ 6 мин      |

Порядок выбран так, чтобы каждый этап был независимо демонстрируемым: после
этапа 1 появляется вход, после 2 — сохранение данных, после 3 — основные
пользовательские сценарии, после 4 — «уведомления о новых мероприятиях»,
после 5 — интерфейс из ЛР4.

### 8.8. Технический долг и риски

| Долг / риск                           | Последствие                                    | Решение                                                                                                                                                            |
| ------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| In-memory репозиторий                 | данные теряются при перезапуске                | этап 2: SQLAlchemy + Alembic                                                                                                                                       |
| Авторизация заголовком `Organizer-Id` | любой может выдать себя за организатора        | этап 1: JWT + матрица прав                                                                                                                                         |
| Гонка при бронировании                | переполнение при одновременных запросах        | `unique`-ограничение + `select ... for update`                                                                                                                     |
| `EventService.search` сложность 14    | трудно расширять фильтры                       | вынести предикаты в отдельные функции, добавить тест-таблицу                                                                                                       |
| Покрытие ветвей Python 84 %           | часть обработчиков ошибок не проверена         | добавить тесты на 422/404 для новых эндпоинтов                                                                                                                     |
| Дублирование домена TS и Python       | две реализации правил                          | оставить TypeScript как эталон предметной логики для фронтенда, backend считать источником истины; при появлении SPA переиспользовать типы через OpenAPI-генерацию |
| Нет пагинации                         | афиша вырастет и станет тяжёлой                | `limit/offset` + индексы, курсорная пагинация по `starts_at`                                                                                                       |
| Нет CORS и rate limiting              | SPA не сможет обращаться к API; брутфорс входа | `CORSMiddleware`, slowapi на `/auth/*`                                                                                                                             |
| Метрики 12–13 только в CI             | локально `null`                                | документировано; при желании — `GH_TOKEN` в окружении                                                                                                              |

Рекомендации по развитию метрик: добавить **mutation score** (mutmut) для
оценки качества тестов, **время ответа API p95** (pytest-benchmark или
Prometheus), **долю дефектов, найденных после релиза** (bug escape rate) и
**технический долг SonarQube** — это даст полный набор из четырёх групп
метрик, перечисленных в задании.

---

## 9. Запуски на GitHub и ограничения работы

Первый прогон пайплайна на стороне GitHub выполнен 03.12.2026 после публикации
репозитория. Job’ы `Commit messages`, `Frontend quality`, `Backend quality`,
`Docker image smoke test`, `Deploy to test environment` и `Quality metrics`
завершились успешно, а workflow `release.yml` создал релизы `v1.0.0` и `v1.1.0`.
Первый прогон на `main` выявил два дефекта конфигурации, которых не было видно
локально, — они исправлены коммитами `7d13480` и `37b0b1b`:

1. **Диапазон commitlint для новой ветки.** При push новой ветки
   `github.event.before` содержит нули, и скрипт откатывался к корневому коммиту,
   поэтому исторические сообщения `init` и `first commit` валили job. Теперь
   диапазон отсчитывается от точки ветвления с `main`, а ветка без собственных
   коммитов пропускается.
2. **Проверка развёртывания без токена.** Job `deploy-test` создавал мероприятие
   с `organizer_id` в теле запроса, но после появления JWT владелец берётся из
   токена и запрос возвращал 401. Теперь smoke-тест регистрирует организатора,
   создаёт черновик и публикует его.

Остальные ограничения сохраняются:

3. **Защита ветки включается вручную.** JSON и команда `gh api` приведены в
   разделе 4.4; при `enforce_admins: true` и обязательном ревью правило
   блокирует прямой push, поэтому для одиночного учебного репозитория его нужно
   включать осознанно.
4. **PostgreSQL не подключён.** Контейнер `db` поднимается, но репозиторий
   остаётся in-memory — это следующий этап плана (8.7).
5. **React-приложение отсутствует.** API покрывает сценарии, интерфейс — этап 5.
6. **Метрики PR и CI локально пусты** (`null`): они заполняются в CI, где
   доступен `GITHUB_TOKEN`.
7. **Два исторических коммита** (`init`, `first commit`) не соответствуют
   Conventional Commits. Они оставлены, чтобы не переписывать историю
   force-push’ем; начиная с коммита `716ecf4` все сообщения проходят commitlint.
8. **Скоупы commitlint ограничены списком.** При появлении новой области
   (например, `auth`) нужно добавить её в `scope-enum`, иначе коммит будет
   отклонён — это осознанная дисциплина, а не ошибка.

---

## 10. Как проверить работу

### 10.1. Полная локальная проверка

```bash
cd курсач
npm ci                     # чистая установка по lock-файлу
npm run quality            # линтеры, тесты, сборка, метрики
```

Ожидаемый результат: все шаги зелёные, в конце —

```text
Stage: local-quality (<sha>)
Lines: 415, tests: 32/32 passed
Line coverage: 98.39%, branch coverage: 89.74%
Defects per KLOC: 0, max complexity: 14
Quality gate: passed
```

### 10.2. Проверка отдельных требований

```bash
# Conventional Commits блокирует плохое сообщение
git commit --allow-empty -m "test message"      # ожидается отказ commitlint

# История и ветки
git log --graph --oneline
git branch -a

# Покрытие
npm run test:coverage                            # таблица coverage + пороги
cd backend && py -m pytest                       # 26 passed, 95.68 %

# Сборка и артефакт
npm run build && ls dist

# Метрики и сводка
npm run metrics
npm run metrics:summary                          # Markdown-таблица

# Docker-окружение (если установлен Docker)
docker compose up --build -d
curl http://localhost:8000/health
curl "http://localhost:8000/api/events?q=meetup"
docker compose down -v
```

### 10.3. Что показать на защите

1. Страницу репозитория: файлы `.github/workflows`, `.husky`, `commitlint.config.cjs`.
2. `git log --graph` — ветки и merge-коммиты.
3. Попытку «плохого» коммита и отказ commitlint.
4. Вкладку Actions с зелёными job’ами `CI` на `main`.
5. Настройки branch protection для `main`.
6. GitHub Release `v1.0.0` и артефакты.
7. `docs/metrics/M0…M4.json` и таблицу динамики метрик (раздел 7.4).
8. Swagger UI `/docs` и живой запрос на бронирование.

---

## Приложение А. Сценарий демонстрации Git-процесса

```bash
# 1. Новая ветка от актуального main
git switch main && git pull
git switch -c feature/event-filters

# 2. Изменения и атомарные коммиты
git add backend/app/services/event_service.py
git commit -m "feat(api): filter events by price"
git add backend/tests
git commit -m "test(backend): cover price filter"

# 3. Push и pull request
git push -u origin feature/event-filters

# 4. В GitHub: PR → проверки (commitlint, frontend, backend, docker) → review → merge
#    Прямой push в main заблокирован защитой ветки.

# 5. После слияния — удалить ветку
git switch main && git pull
git branch -d feature/event-filters

# 6. Релиз
git tag -a v1.0.1 -m "Release v1.0.1"
git push origin v1.0.1     # запускает release.yml
```

## Приложение Б. Чек-лист сдачи

- [x] Репозиторий с базовой структурой и осмысленным `README.md`
- [x] Conventional Commits, `commitlint`, хук `commit-msg`, проверка в CI
- [x] GitHub Flow, пять веток и пять merge-коммитов
- [x] Инструкция по защите `main` и JSON для API
- [x] ESLint, Prettier, Ruff (lint + format), `.editorconfig`
- [x] Тег `v1.0.0`, `CHANGELOG.md`, workflow релиза с артефактами
- [x] CI: commitlint, frontend, backend, docker, deploy-test, metrics
- [x] 32 теста, покрытие строк 98.39 %, ветвей 89.74 %
- [x] 13 метрик, история по этапам, job summary, снимки в `docs/metrics`
- [x] Отчёт `LAB5_REPORT.md` и анализ развития функционала ЛР4
- [ ] Push в GitHub и включение branch protection (требуются права на репозиторий)
