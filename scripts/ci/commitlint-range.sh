#!/usr/bin/env bash
# Проверяет сообщения коммитов в диапазоне FROM..TO через Commitlint.
# Пример: bash scripts/ci/commitlint-range.sh origin/main HEAD
set -euo pipefail

FROM="${1:-}"
TO="${2:-HEAD}"

# Для новой ветки github.event.before содержит нули. Тогда проверяем только то,
# что ветка добавила относительно main: коммиты, созданные до соглашения о
# сообщениях (init, first commit), уже находятся в main и повторно не проверяются.
if [ -z "$FROM" ] || [ "$FROM" = "0000000000000000000000000000000000000000" ] ||
  ! git cat-file -e "${FROM}^{commit}" 2>/dev/null; then
  if ! git rev-parse --verify --quiet refs/remotes/origin/main > /dev/null; then
    git fetch --no-tags --quiet origin main:refs/remotes/origin/main || true
  fi
  if git rev-parse --verify --quiet refs/remotes/origin/main > /dev/null; then
    FROM="$(git merge-base "$TO" origin/main || true)"
    echo "Range start is unknown, validating commits added since main: ${FROM:-none}"
  else
    echo "Range start is unknown and main is not available, skipping validation"
    exit 0
  fi
fi

# Ветка без собственных коммитов: проверять нечего.
if [ -z "$FROM" ] || [ "$FROM" = "$(git rev-parse "$TO")" ]; then
  echo "No new commits to validate"
  exit 0
fi

echo "Validating commits in range $FROM..$TO"
npx --no -- commitlint --from "$FROM" --to "$TO" --verbose
