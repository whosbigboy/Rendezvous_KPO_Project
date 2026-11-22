#!/usr/bin/env bash
# Замер метрик на исторических коммитах: worktree создаётся внутри репозитория,
# поэтому Node находит корневой node_modules без установки зависимостей.
# Код и тесты берутся из измеряемого этапа, метрики считает текущий сборщик.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT_DIR="$ROOT/reports/stages"
mkdir -p "$OUT_DIR"

measure() {
  local sha="$1"
  local name="$2"
  local rel=".stages/$name"

  (cd "$ROOT" && git worktree add --force --detach "$rel" "$sha" >/dev/null 2>&1) || {
    echo "cannot create worktree for $name"
    return 1
  }

  cd "$ROOT/$rel" || return 1
  mkdir -p reports coverage

  "$ROOT/node_modules/.bin/eslint" . --format json --output-file reports/eslint.json >/dev/null 2>&1
  "$ROOT/node_modules/.bin/vitest" run --coverage --reporter=default --reporter=json \
    --outputFile.json=reports/vitest.json >/dev/null 2>&1

  (
    cd backend || exit 1
    py -m ruff check app tests --output-format=json --output-file=../reports/ruff.json >/dev/null 2>&1
    py -m radon cc app -j -O ../reports/complexity-python.json >/dev/null 2>&1
    py -m pytest --cov=app --cov-branch --cov-report=json:../reports/coverage-python.json \
      --junitxml=../reports/pytest.xml >/dev/null 2>&1
  )

  rm -rf scripts
  cp -r "$ROOT/scripts" scripts

  STAGE="$name" node scripts/collect-metrics.mjs >/dev/null 2>&1
  cp reports/metrics.json "$OUT_DIR/$name.json"
  echo "measured $name ($sha)"

  cd "$ROOT" || return 1
  git worktree remove --force "stages/$name" >/dev/null 2>&1
  git worktree remove --force "$rel" >/dev/null 2>&1
}

measure 716ecf4 M0-scaffold
measure 80ff9e9 M1-ci
measure 5d7cf78 M2-tests
measure 4d5cd3f M3-metrics

echo "done"
