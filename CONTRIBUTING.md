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

Прямой push в `main` не проходит проверки: включена защита ветки. Для слияния
через pull request обязательны зелёные проверки `Commit messages`,
`Frontend quality`, `Backend quality` и `Docker image smoke test`, запрещены
force push и удаление ветки. Владелец репозитория сохраняет право исключения
(`enforce_admins: false`) — иначе в одиночном учебном проекте автор не сможет
слить собственный PR: GitHub не разрешает одобрять свой PR. В командной работе
включается `required_approving_review_count: 1`, и исключение отключается.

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

## 6. Ежедневный цикл: коммит → push → pull request

### 6.1 Одна задача — одна ветка

```bash
git switch main
git pull --ff-only
git switch -c fix/capacity-check
```

Ветка живёт часы, максимум дни. Если задача не влезает — её делят на несколько
веток: длинная ветка = большой diff, дорогое ревью и конфликты.

### 6.2 Коммит

Один коммит — одно законченное изменение (ориентир до 300 строк). Файлы
добавляются по смыслу, а не «всё, что изменилось»:

```bash
git add backend/app/services/booking_service.py backend/tests/test_bookings_api.py
git commit -m "fix(backend): reject booking when capacity is exhausted" -m "Проверка считала только активные брони и пропускала бронь на последнее
место. Расчёт вынесен в сервис и покрыт тестом на граничный случай."
```

`subject` — повелительное наклонение, нижний регистр, без точки, до 100
символов. Тело — **почему** изменение нужно, а не пересказ диффа; строки до
120 символов.

| Плохо                                         | Что нарушено               | Как надо                                      |
| --------------------------------------------- | -------------------------- | --------------------------------------------- |
| `fixed bug`                                   | нет типа и области         | `fix(backend): reject booking above capacity` |
| `feat: Added event API`                       | прошедшее время, заглавная | `feat(api): add event cancel endpoint`        |
| `update`                                      | нет смысла                 | `docs(repo): describe branch protection`      |
| `ci(commitlint): tune the range`              | область вне `scope-enum`   | `ci: validate commits added by a branch`      |
| `feat(api): add events, fix tests, bump deps` | три изменения в одном      | три отдельных коммита                         |

### 6.3 Проверка перед push

```bash
npm run quality     # линтеры, тесты, покрытие, сборка, метрики — 15–30 с
```

Это тот же набор, что в CI. Если хук `pre-commit` упал на `format:check` —
выполнить `npm run format` и повторить коммит. Флаг `--no-verify` не
используется: он лишь переносит падение в CI.

### 6.4 Push

```bash
git push -u origin fix/capacity-check    # первый раз
git push                                 # дальше
```

Push выполняется только в свою ветку. `main` меняется слиянием, а не push'ем:
так в истории остаётся точка интеграции и видно, какие проверки её пропустили.

### 6.5 Pull request

Заголовок = суть изменения (обычно subject главного коммита), описание — по
шаблону `.github/pull_request_template.md`:

```text
## Что изменено
Проверка вместимости перенесена в сервис, добавлен тест на последнее место.

## Зачем
Бронь сверх лимита проходила при отменённых бронях в истории.

## Как проверено
npm run quality — 73 passed, покрытие 95,12 %; вручную: 11-я бронь при capacity=10 → 409.

## Чек-лист
- [x] коммиты по Conventional Commits
- [x] тесты добавлены
- [x] документация обновлена
```

PR не мержится, пока красный хотя бы один из обязательных job'ов.

### 6.6 Слияние и уборка

```bash
git switch main
git pull --ff-only
git merge --no-ff fix/capacity-check
git push origin main
git push origin --delete fix/capacity-check
git branch -d fix/capacity-check
```

В интерфейсе GitHub — кнопка **Create a merge commit**, затем **Delete branch**.
Squash и rebase не используются: merge-коммит сохраняет границу ветки, и её
можно откатить одним `git revert -m 1`.

### 6.7 Если что-то упало

- **Хук.** Причина в сообщении хука: `format:check` → `npm run format`;
  `commit-msg` → поправить сообщение (`git commit --amend`), код не трогая.
- **CI.** Открыть run → job → шаг → лог; воспроизвести ту же команду локально.
  Сводка «job failed» без шага бесполезна.
- **Забыт файл.** До push: `git add` + `git commit --amend --no-edit`. После
  push — новый коммит `fix(...)`, история не переписывается.
- **Ветка отстала.** `git fetch origin && git rebase origin/main`, разрешить
  конфликты, `npm run quality`, затем `git push --force-with-lease` — только в
  своей ветке, никогда в `main`.

## 7. Что проверяется автоматически

| Момент                 | Проверка                                                        | Где настроено                     | Что блокирует           |
| ---------------------- | --------------------------------------------------------------- | --------------------------------- | ----------------------- |
| сохранение файла       | ESLint, Prettier в редакторе                                    | настройки IDE                     | ничего                  |
| `git commit`           | ESLint + Prettier                                               | `.husky/pre-commit`               | коммит                  |
| `git commit`           | Conventional Commits                                            | `.husky/commit-msg`, `commitlint` | коммит                  |
| push / pull request    | 6 job'ов: сообщения, frontend, backend, docker, deploy, metrics | `.github/workflows/ci.yml`        | слияние                 |
| тег `v*`               | проверки, артефакты, GitHub Release                             | `.github/workflows/release.yml`   | релиз                   |
| расписание (пн, 06:00) | снимок 13 метрик                                                | `.github/workflows/metrics.yml`   | ничего (информационный) |

Локальный `npm run quality` повторяет шаги CI, поэтому расхождение между ними —
сигнал о разнице окружений. Так и обнаружился дефект `deploy-test`: локально
compose-окружение не поднимается, и 401 на создании мероприятия проявился только
на раннере.

## 8. Релизы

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
