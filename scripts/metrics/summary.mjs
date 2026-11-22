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
  sourceFiles: "Исходных файлов",
  sourceLines: "Строк кода",
  testFiles: "Тестовых файлов",
  estimatedCyclomaticComplexity: "Цикломатическая сложность (суммарно)",
  lintErrors: "Ошибок линтера",
  lintWarnings: "Предупреждений линтера",
  coverageLinesPercent: "Покрытие строк, %",
  commitCount: "Коммитов",
  "static.eslintErrors": "Ошибки ESLint",
  "static.eslintWarnings": "Предупреждения ESLint",
  "static.ruffViolations": "Замечания Ruff",
  "static.defectsPerKloc": "Плотность дефектов на 1000 строк",
  "static.cyclomatic.total": "Цикломатическая сложность (суммарно)",
  "static.cyclomatic.average": "Средняя сложность функции",
  "static.cyclomatic.max": "Максимальная сложность функции",
  "static.cyclomatic.functions": "Проанализировано функций",
  "coverage.ts.linesPct": "Покрытие строк TS, %",
  "coverage.ts.branchesPct": "Покрытие ветвлений TS, %",
  "coverage.python.linesPct": "Покрытие строк Python, %",
  "coverage.python.branchesPct": "Покрытие ветвлений Python, %",
  "coverage.linesPct": "Покрытие строк (всего), %",
  "coverage.branchesPct": "Покрытие ветвлений (всего), %",
  "tests.total": "Всего тестов",
  "tests.passed": "Пройдено тестов",
  "tests.failed": "Упало тестов",
  "tests.durationMs": "Время выполнения тестов, мс",
  "tests.ts.total": "Тестов TypeScript",
  "tests.python.total": "Тестов Python",
  "git.commits": "Коммитов в репозитории",
  "git.mergeCommits": "Merge-коммитов",
  "git.commitsPerWeek": "Коммитов в неделю",
  "git.averageCommitLines": "Средний размер коммита, строк",
  "git.averageBranchLifetimeHours": "Среднее время жизни ветки, ч",
  "git.branchesMerged": "Слитых веток",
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
  const label = LABELS[key];
  const formatted =
    value === null || value === undefined ? "—" : (FORMATTERS[key] ?? String)(value);
  console.log(`| ${label} | ${formatted} |`);
}

console.log("");
