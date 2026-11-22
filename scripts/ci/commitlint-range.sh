#!/usr/bin/env bash
# Проверяет сообщения коммитов в диапазоне FROM..TO через Commitlint.
# Пример: bash scripts/ci/commitlint-range.sh origin/main HEAD
set -euo pipefail

FROM="${1:-}"
TO="${2:-HEAD}"

# Для новой ветки github.event.before содержит нули — берём корневой коммит.
if [ -z "$FROM" ] || [ "$FROM" = "0000000000000000000000000000000000000000" ] ||
  ! git cat-file -e "${FROM}^{commit}" 2>/dev/null; then
  FROM="$(git rev-list --max-parents=0 "$TO" | tail -n 1)"
  echo "Range start is unknown, validating history from the root commit $FROM"
fi

echo "Validating commits in range $FROM..$TO"
npx --no -- commitlint --from "$FROM" --to "$TO" --verbose
