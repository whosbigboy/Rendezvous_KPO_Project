import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

import { complexityMetrics } from "./metrics/complexity.mjs";
import { gitMetrics } from "./metrics/git-metrics.mjs";
import { githubMetrics } from "./metrics/github.mjs";
import { inspectSources } from "./metrics/sources.mjs";

mkdirSync("reports", { recursive: true });

const readJson = (path) => {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    console.warn(`Cannot parse ${path}: ${error.message}`);
    return null;
  }
};

const round = (value, digits = 2) =>
  value === null || value === undefined || Number.isNaN(value)
    ? null
    : Number(Number(value).toFixed(digits));

const ratioPercent = (covered, total) => (total ? round((covered / total) * 100) : null);

const sources = inspectSources();

// --- 1-3. Статический анализ: ESLint, Ruff, плотность дефектов ---
const eslintResults = readJson("reports/eslint.json");
const eslint = Array.isArray(eslintResults)
  ? eslintResults.reduce(
      (totals, result) => ({
        errors: totals.errors + (result.errorCount ?? 0),
        warnings: totals.warnings + (result.warningCount ?? 0)
      }),
      { errors: 0, warnings: 0 }
    )
  : null;

const ruffReport = readJson("reports/ruff.json");
const ruffViolations = Array.isArray(ruffReport) ? ruffReport.length : null;

const defectCount = (eslint?.errors ?? 0) + (eslint?.warnings ?? 0) + (ruffViolations ?? 0);
const defectsPerKloc = sources.lines > 0 ? round(defectCount / (sources.lines / 1000)) : null;

// --- 4. Цикломатическая сложность ---
const complexity = complexityMetrics(sources);

// --- 5-6. Покрытие строк и ветвлений ---
const tsCoverageReport = readJson("coverage/coverage-summary.json")?.total ?? null;
const pyCoverageReport = readJson("reports/coverage-python.json")?.totals ?? null;
const webCoverageReport = readJson("reports/coverage-web/coverage-summary.json")?.total ?? null;

const tsCoverage = {
  linesPct: round(tsCoverageReport?.lines?.pct),
  statementsPct: round(tsCoverageReport?.statements?.pct),
  functionsPct: round(tsCoverageReport?.functions?.pct),
  branchesPct: round(tsCoverageReport?.branches?.pct)
};
const pythonCoverage = {
  linesPct: ratioPercent(pyCoverageReport?.covered_lines, pyCoverageReport?.num_statements),
  statementsPct: ratioPercent(pyCoverageReport?.covered_lines, pyCoverageReport?.num_statements),
  functionsPct: null,
  branchesPct: ratioPercent(pyCoverageReport?.covered_branches, pyCoverageReport?.num_branches)
};
const webCoverage = {
  linesPct: round(webCoverageReport?.lines?.pct),
  statementsPct: round(webCoverageReport?.statements?.pct),
  functionsPct: round(webCoverageReport?.functions?.pct),
  branchesPct: round(webCoverageReport?.branches?.pct)
};

const combinedLines = (() => {
  const tsTotal = tsCoverageReport?.lines?.total ?? 0;
  const tsCovered = tsCoverageReport?.lines?.covered ?? 0;
  const pyTotal = pyCoverageReport?.num_statements ?? 0;
  const pyCovered = pyCoverageReport?.covered_lines ?? 0;
  const webTotal = webCoverageReport?.lines?.total ?? 0;
  const webCovered = webCoverageReport?.lines?.covered ?? 0;
  return ratioPercent(tsCovered + pyCovered + webCovered, tsTotal + pyTotal + webTotal);
})();
const combinedBranches = (() => {
  const tsTotal = tsCoverageReport?.branches?.total ?? 0;
  const tsCovered = tsCoverageReport?.branches?.covered ?? 0;
  const pyTotal = pyCoverageReport?.num_branches ?? 0;
  const pyCovered = pyCoverageReport?.covered_branches ?? 0;
  const webTotal = webCoverageReport?.branches?.total ?? 0;
  const webCovered = webCoverageReport?.branches?.covered ?? 0;
  return ratioPercent(tsCovered + pyCovered + webCovered, tsTotal + pyTotal + webTotal);
})();

// --- 7-8. Тесты и время их выполнения ---
const vitestDurationMs = (report) => {
  const results = report?.testResults ?? [];
  const end = Math.max(...results.map((item) => item.endTime ?? 0), 0);
  const start = report?.startTime ?? 0;
  return start && end > start ? Math.round(end - start) : null;
};

const emptyTests = { total: null, passed: null, failed: null, durationMs: null };
const vitest = readJson("reports/vitest.json");
const tsTests = vitest
  ? {
      total: vitest.numTotalTests ?? null,
      passed: vitest.numPassedTests ?? null,
      failed: vitest.numFailedTests ?? null,
      durationMs: vitestDurationMs(vitest)
    }
  : { ...emptyTests };

const vitestWeb = readJson("reports/vitest-web.json");
const webTests = vitestWeb
  ? {
      total: vitestWeb.numTotalTests ?? null,
      passed: vitestWeb.numPassedTests ?? null,
      failed: vitestWeb.numFailedTests ?? null,
      durationMs: vitestDurationMs(vitestWeb)
    }
  : { ...emptyTests };

const pytestXml = existsSync("reports/pytest.xml")
  ? readFileSync("reports/pytest.xml", "utf8")
  : null;
const pytestSuiteTag = pytestXml
  ? /<testsuite\b[^>]*>/.exec(pytestXml.replace(/\n/g, " "))?.[0]
  : null;
const xmlAttribute = (tag, name) => {
  const match = new RegExp(`${name}="([^"]*)"`).exec(tag ?? "");
  return match ? Number(match[1]) : null;
};
const pythonTests = pytestSuiteTag
  ? {
      total: xmlAttribute(pytestSuiteTag, "tests"),
      passed:
        xmlAttribute(pytestSuiteTag, "tests") -
        xmlAttribute(pytestSuiteTag, "failures") -
        xmlAttribute(pytestSuiteTag, "errors"),
      failed: xmlAttribute(pytestSuiteTag, "failures") + xmlAttribute(pytestSuiteTag, "errors"),
      durationMs: Math.round(xmlAttribute(pytestSuiteTag, "time") * 1000)
    }
  : { ...emptyTests };

const playwrightXml = existsSync("reports/playwright/results.xml")
  ? readFileSync("reports/playwright/results.xml", "utf8").replace(/\n/g, " ")
  : null;
const playwrightRootTag = playwrightXml ? /<testsuites\b[^>]*>/.exec(playwrightXml)?.[0] : null;
const playwrightTotal = xmlAttribute(playwrightRootTag, "tests");
const e2eTests =
  playwrightRootTag && playwrightTotal !== null
    ? {
        total: playwrightTotal,
        passed:
          playwrightTotal -
          xmlAttribute(playwrightRootTag, "failures") -
          xmlAttribute(playwrightRootTag, "errors"),
        failed:
          xmlAttribute(playwrightRootTag, "failures") + xmlAttribute(playwrightRootTag, "errors"),
        durationMs: Math.round(xmlAttribute(playwrightRootTag, "time") * 1000)
      }
    : { ...emptyTests };

const sumMetric = (key) => {
  const values = [tsTests[key], pythonTests[key], webTests[key], e2eTests[key]].filter(
    (value) => value !== null
  );
  return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
};

// --- 9-13. Метрики процесса, ревью и CI ---
const git = gitMetrics();
const remote = await githubMetrics();

const localPipeline = readJson("reports/pipeline.json");
const pipeline = {
  ...remote.pipeline,
  durationMs: localPipeline?.durationMs ?? remote.pipeline.averageDurationMs,
  successRatePct: localPipeline
    ? localPipeline.success
      ? 100
      : 0
    : remote.pipeline.successRatePct,
  steps: localPipeline?.steps ?? null
};

const tests = {
  total: sumMetric("total"),
  passed: sumMetric("passed"),
  failed: sumMetric("failed"),
  durationMs: sumMetric("durationMs") === null ? null : Math.round(sumMetric("durationMs")),
  ts: tsTests,
  python: pythonTests,
  web: webTests,
  e2e: e2eTests
};

const coverage = {
  linesPct: combinedLines,
  branchesPct: combinedBranches,
  ts: tsCoverage,
  python: pythonCoverage,
  web: webCoverage
};

const checks = {
  lint: eslint ? eslint.errors === 0 && (ruffViolations ?? 0) === 0 : false,
  tests: tests.total !== null ? tests.failed === 0 && tests.total > 0 : false,
  lineCoverage: (coverage.linesPct ?? 0) >= 80,
  branchCoverage: (coverage.branchesPct ?? 0) >= 70
};

const metrics = {
  schemaVersion: 2,
  stage: process.env.STAGE ?? "local",
  measuredAt: new Date().toISOString(),
  commit: git.headCommit,
  branch: git.branch,
  code: {
    sourceFiles: sources.files,
    sourceLines: sources.lines,
    testFiles: sources.testFiles,
    testLines: sources.testLines,
    typescript: { files: sources.typescript.files, lines: sources.typescript.lines },
    python: { files: sources.python.files, lines: sources.python.lines }
  },
  static: {
    eslintErrors: eslint?.errors ?? null,
    eslintWarnings: eslint?.warnings ?? null,
    ruffViolations,
    defectCount,
    defectsPerKloc,
    cyclomatic: complexity.combined,
    cyclomaticTs: complexity.ts,
    cyclomaticPython: complexity.python
  },
  coverage,
  tests,
  git,
  review: remote.review,
  pipeline,
  qualityGate: {
    passed: Object.values(checks).every(Boolean),
    checks
  }
};

writeFileSync("reports/metrics.json", `${JSON.stringify(metrics, null, 2)}\n`);

const historyPath = "reports/metrics-history.json";
const history = readJson(historyPath) ?? [];
const existingIndex = history.findIndex(
  (entry) => entry.stage === metrics.stage && entry.commit === metrics.commit
);
if (existingIndex >= 0) history[existingIndex] = metrics;
else history.push(metrics);
writeFileSync(historyPath, `${JSON.stringify(history.slice(-50), null, 2)}\n`);

console.log(
  [
    `Stage: ${metrics.stage} (${metrics.commit})`,
    `Lines: ${metrics.code.sourceLines}, tests: ${metrics.tests.passed}/${metrics.tests.total} passed`,
    `Line coverage: ${metrics.coverage.linesPct}%, branch coverage: ${metrics.coverage.branchesPct}%`,
    `Defects per KLOC: ${metrics.static.defectsPerKloc}, max complexity: ${metrics.static.cyclomatic.max}`,
    `Quality gate: ${metrics.qualityGate.passed ? "passed" : "failed"}`
  ].join("\n")
);
