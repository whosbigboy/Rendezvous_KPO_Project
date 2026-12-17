import { existsSync, readFileSync } from "node:fs";

const metricsPath = process.argv[2] ?? "reports/metrics.json";

if (!existsSync(metricsPath)) {
  console.log("_Метрики не найдены: файл reports/metrics.json отсутствует._");
  process.exit(0);
}

const metrics = JSON.parse(readFileSync(metricsPath, "utf8"));

const LABELS = {
  measuredAt: "Дата замера",
  stage: "Этап",
  commit: "Коммит",
  branch: "Ветка",
  "code.sourceFiles": "Исходных файлов",
  "code.sourceLines": "Строк кода",
  "code.testFiles": "Тестовых файлов",
  "code.testLines": "Строк тестов",
  "static.eslintErrors": "Ошибки ESLint",
  "static.eslintWarnings": "Предупреждения ESLint",
  "static.ruffViolations": "Замечания Ruff",
  "static.defectCount": "Всего дефектов",
  "static.defectsPerKloc": "Плотность дефектов на 1000 строк",
  "static.cyclomatic.total": "Цикломатическая сложность (суммарно)",
  "static.cyclomatic.average": "Средняя сложность функции",
  "static.cyclomatic.max": "Максимальная сложность функции",
  "static.cyclomatic.functions": "Проанализировано функций",
  "static.cyclomatic.perKloc": "Сложность на 1000 строк",
  "coverage.linesPct": "Покрытие строк (всего), %",
  "coverage.branchesPct": "Покрытие ветвлений (всего), %",
  "coverage.ts.linesPct": "Покрытие строк TypeScript, %",
  "coverage.ts.branchesPct": "Покрытие ветвлений TypeScript, %",
  "coverage.python.linesPct": "Покрытие строк Python, %",
  "coverage.python.branchesPct": "Покрытие ветвлений Python, %",
  "coverage.web.linesPct": "Покрытие строк Web, %",
  "coverage.web.branchesPct": "Покрытие ветвлений Web, %",
  "tests.total": "Всего тестов",
  "tests.passed": "Пройдено тестов",
  "tests.failed": "Упало тестов",
  "tests.durationMs": "Время выполнения тестов, мс",
  "tests.ts.total": "Тестов Domain TypeScript",
  "tests.python.total": "Тестов Python",
  "tests.web.total": "Тестов Web (Vitest)",
  "tests.web.passed": "Пройдено Web-тестов",
  "tests.web.durationMs": "Время Web-тестов, мс",
  "tests.e2e.total": "Тестов E2E (Playwright)",
  "tests.e2e.passed": "Пройдено E2E-тестов",
  "tests.e2e.durationMs": "Время E2E-тестов, мс",
  "git.commits": "Коммитов в репозитории",
  "git.mergeCommits": "Merge-коммитов",
  "git.mergedBranches": "Слитых веток",
  "git.commitsPerDay": "Коммитов в день",
  "git.commitsPerWeek": "Коммитов в неделю",
  "git.historySpanDays": "История репозитория, дней",
  "git.averageCommitLines": "Средний размер коммита, строк",
  "git.maxCommitLines": "Максимальный размер коммита, строк",
  "git.averageBranchLifetimeHours": "Среднее время жизни ветки, ч",
  "review.openPullRequests": "Открытых pull request",
  "review.mergedPullRequests": "Слитых pull request",
  "review.closedPullRequests": "Закрытых pull request",
  "pipeline.durationMs": "Время пайплайна, мс",
  "pipeline.successRatePct": "Доля успешных запусков, %",
  "pipeline.runs": "Запусков пайплайна",
  "qualityGate.passed": "Порог качества"
};

const FORMATTERS = {
  measuredAt: (value) => String(value).replace("T", " ").slice(0, 19),
  "tests.durationMs": (value) => `${Math.round(Number(value))}`,
  "pipeline.durationMs": (value) => `${Math.round(Number(value))}`,
  "qualityGate.passed": (value) => (value ? "пройден ✅" : "не пройден ❌")
};

const flatten = (value, prefix = "") => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return [[prefix.replace(/\.$/, ""), value]];
  }
  return Object.entries(value).flatMap(([key, item]) => flatten(item, `${prefix}${key}.`));
};

const rows = flatten(metrics).filter(([key]) => LABELS[key]);

const stage = metrics.stage ? ` (этап: ${metrics.stage})` : "";
console.log(`## Метрики качества${stage}`);
console.log("");
console.log("| Метрика | Значение |");
console.log("| --- | --- |");

for (const [key, value] of rows) {
  const formatted =
    value === null || value === undefined ? "—" : (FORMATTERS[key] ?? String)(value);
  console.log(`| ${LABELS[key]} | ${formatted} |`);
}

const historyPath = "reports/metrics-history.json";
if (existsSync(historyPath)) {
  const history = JSON.parse(readFileSync(historyPath, "utf8"));
  if (Array.isArray(history) && history.length > 1) {
    console.log("");
    console.log("## Динамика по этапам");
    console.log("");
    console.log(
      "| Этап | Коммит | Строк | Тестов | Покрытие строк | Покрытие ветвей | Дефектов | Порог |"
    );
    console.log("| --- | --- | --- | --- | --- | --- | --- | --- |");
    for (const entry of history) {
      console.log(
        `| ${entry.stage} | ${entry.commit} | ${entry.code.sourceLines} | ${entry.tests.total} | ${entry.coverage.linesPct}% | ${entry.coverage.branchesPct}% | ${entry.static.defectsPerKloc} | ${entry.qualityGate.passed ? "✅" : "❌"} |`
      );
    }
  }
}

console.log("");
