# Как участвовать в разработке Rendezvous

Документ описывает правила работы с репозиторием: ветки, коммиты, pull request,
локальные проверки и релизы. Правила совпадают с настройками CI, поэтому
локальная проверка и пайплайн дают одинаковый результат.

## 1. Подготовка окружения

```bash
npm install        # ставит зависимости и активирует husky-хуки
npm run quality    # полный локальный аналог CI: линтеры, тесты, сборка, метрики
```

Для backend нужен Python 3.11+:

```bash
cd backend
py -m venv .venv
.venv\Scripts\activate
py -m pip install -e ".[dev]"
```

## 2. Стратегия ветвления (GitHub Flow)

`main` всегда содержит рабочее состояние и защищена. Любое изменение
оформляется отдельной короткой веткой от `main`:

```bash
git switch main
git pull
git switch -c feature/event-search
```

| Префикс ветки | Назначение               | Пример                   |
| ------------- | ------------------------ | ------------------------ |
| `feature/`    | новая функциональность   | `feature/booking-cancel` |
| `fix/`        | исправление дефекта      | `fix/capacity-check`     |
| `ci/`         | изменения пайплайна      | `ci/coverage-report`     |
| `test/`       | тесты и тестовые данные  | `test/backend-quality`   |
| `docs/`       | документация             | `docs/lab5-report`       |
| `chore/`      | обслуживание репозитория | `chore/dev-experience`   |

Ветка живёт до слияния в `main`; после слияния она удаляется. Долгоживущих
веток `develop` и `release` нет — это соответствует GitHub Flow, а не Git Flow.

## 3. Сообщения коммитов (Conventional Commits)

Формат: `<type>(<scope>): <subject>`, где `subject` — в нижнем регистре,
в повелительном наклонении, без точки в конце, до 100 символов.

Допустимые типы: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
`build`, `ci`, `chore`, `revert`.

Допустимые области (scope): `api`, `backend`, `frontend`, `domain`, `ci`, `repo`,
`docs`, `release`, `metrics`, `tests`, `deps`, `docker`, `infra`.

Примеры:

```text
feat(api): add event cancel endpoint
fix(backend): reject registration for cancelled event
test(backend): cover capacity limit
ci: validate commit messages on pull requests
docs(repo): describe branch protection rules
```

Сообщение проверяется автоматически: локально — Git-хуком `.husky/commit-msg`,
в CI — job `Commit messages` (`commitlint`). Некорректное сообщение блокирует
и коммит, и pull request. Merge-коммиты исключены из проверки.

## 4. Pull request

1. Ветка запушена в `origin`.
2. Открыт pull request в `main` по шаблону; в описании — что изменено и зачем.
3. Пройдены обязательные проверки:
   - `Commit messages` — сообщения коммитов;
   - `Frontend quality` — ESLint, Prettier, Vitest, сборка;
   - `Backend quality` — Ruff, pytest с покрытием ветвей;
   - `Docker image smoke test` — образ собирается и отвечает на `/health`.
4. Получено одобрение ревьюера (для учебного проекта — владельца репозитория).
5. Слияние выполняется merge-коммитом (`Create a merge commit`), чтобы в истории
   оставалась видимая точка интеграции ветки.

Прямой push в `main` невозможен: включена защита ветки (см. `LAB5_REPORT.md`,
раздел «Защита основной ветки»).

## 5. Локальные проверки перед push

```bash
npm run lint          # ESLint
npm run format:check  # Prettier
npm run test:coverage # Vitest + покрытие
npm run test:backend  # Ruff, Radon, pytest
npm run build         # tsc
npm run quality       # всё сразу + метрики в reports/metrics.json
```

Хук `pre-commit` автоматически запускает `lint` и `format:check`, поэтому
заведомо «грязный» код не попадает в историю.

## 6. Релизы

Проект следует семантическому версионированию (`MAJOR.MINOR.PATCH`):

- `MAJOR` — несовместимые изменения API;
- `MINOR` — новая функциональность без нарушения совместимости;
- `PATCH` — исправления и внутренние улучшения.

Порядок выпуска:

```bash
# версия в package.json, backend/pyproject.toml и CHANGELOG.md
npm run quality
git switch main && git pull
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0
```

Тег запускает workflow `Release`: он повторно прогоняет проверки, собирает
артефакты (`dist/`, архив исходников, снимок метрик), формирует список
изменений по типам коммитов и публикует GitHub Release.
