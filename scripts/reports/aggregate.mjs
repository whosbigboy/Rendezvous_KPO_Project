import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Сводный отчёт о тестировании: собирает JUnit/JSON-отчёты pytest, Vitest
 * (domain TS и web) и Playwright плюс покрытие в reports/test-report.{json,md,html}.
 * Отсутствующие наборы не считаются ошибкой — в отчёте будет «нет данных».
 */

const REPORTS = "reports";

const readText = (path) => (existsSync(path) ? readFileSync(path, "utf8") : null);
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
const percent = (covered, total) => (total ? round((covered / total) * 100) : null);
const decodeXml = (value) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
const attributes = (source) =>
  Object.fromEntries(
    [...source.matchAll(/([A-Za-z_][\w:-]*)="([^"]*)"/g)].map((match) => [
      match[1],
      decodeXml(match[2])
    ])
  );

function parseJunit(xml) {
  if (!xml) return null;
  const root = /<testsuites\b([^>]*)>/.exec(xml);
  let fields = root ? attributes(root[1]) : {};
  if (fields.tests === undefined) {
    // pytest пишет <testsuites> без атрибутов и один <testsuite> с итогами.
    const totals = { tests: 0, failures: 0, errors: 0, skipped: 0, time: 0 };
    for (const match of xml.matchAll(/<testsuite\b([^>]*)>/g)) {
      const suite = attributes(match[1]);
      if (suite.tests === undefined) continue;
      totals.tests += Number(suite.tests);
      totals.failures += Number(suite.failures ?? 0);
      totals.errors += Number(suite.errors ?? 0);
      totals.skipped += Number(suite.skipped ?? 0);
      totals.time += Number(suite.time ?? 0);
    }
    fields = Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, String(value)]));
  }
  const tests = Number(fields.tests ?? 0);
  const failures = Number(fields.failures ?? 0);
  const errors = Number(fields.errors ?? 0);
  const skipped = Number(fields.skipped ?? 0);
  const failed = failures + errors;

  const failuresList = [];
  const casePattern = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  for (const match of xml.matchAll(casePattern)) {
    const body = match[2] ?? "";
    const failure = /<(failure|error)\b([^>]*)/.exec(body);
    if (!failure) continue;
    const test = attributes(match[1]);
    const detail = attributes(failure[2] ?? "");
    const name = [test.classname, test.name].filter(Boolean).join(" :: ");
    failuresList.push({
      name,
      message: (detail.message ?? failure[1]).slice(0, 500)
    });
  }

  return {
    total: tests,
    passed: tests - failed - skipped,
    failed,
    skipped,
    durationMs: Math.round(Number(fields.time ?? 0) * 1000),
    failures: failuresList
  };
}

function fromVitestJson(report) {
  if (!report) return null;
  const results = report.testResults ?? [];
  const end = Math.max(...results.map((item) => item.endTime ?? 0), 0);
  const start = report.startTime ?? 0;
  const failures = results.flatMap((file) =>
    (file.assertionResults ?? [])
      .filter((test) => test.status === "failed")
      .map((test) => ({
        name: `${file.name} :: ${test.fullName ?? test.title}`,
        message: (test.failureMessages ?? []).join("\n").slice(0, 500)
      }))
  );
  return {
    total: report.numTotalTests ?? null,
    passed: report.numPassedTests ?? null,
    failed: report.numFailedTests ?? null,
    skipped: report.numPendingTests ?? null,
    durationMs: start && end > start ? Math.round(end - start) : null,
    failures
  };
}

const emptySuite = (id, title, report) => ({
  id,
  title,
  total: null,
  passed: null,
  failed: null,
  skipped: null,
  durationMs: null,
  report,
  failures: []
});

function suite(id, title, report, data) {
  return { id, title, report, ...(data ?? emptySuite(id, title, report)) };
}

// --- Наборы тестов ---

const pytest = parseJunit(readText(`${REPORTS}/pytest.xml`));
const domainJson = readJson(`${REPORTS}/vitest.json`);
const webJunit = parseJunit(readText(`${REPORTS}/vitest-web.xml`));
const webJson = fromVitestJson(readJson(`${REPORTS}/vitest-web.json`));
const e2eJunit = parseJunit(readText(`${REPORTS}/playwright/results.xml`));

const suites = [
  suite("backend", "Backend pytest", "reports/pytest.xml", pytest),
  suite(
    "domain",
    "Domain TS Vitest",
    "reports/vitest.json",
    domainJson ? fromVitestJson(domainJson) : null
  ),
  suite("web", "Web Vitest", "reports/vitest-web.xml", webJunit ?? webJson),
  suite("e2e", "E2E Playwright", "reports/playwright/results.xml", e2eJunit)
];

const totals = suites.reduce(
  (acc, item) => ({
    total: (acc.total ?? 0) + (item.total ?? 0),
    passed: (acc.passed ?? 0) + (item.passed ?? 0),
    failed: (acc.failed ?? 0) + (item.failed ?? 0),
    skipped: (acc.skipped ?? 0) + (item.skipped ?? 0),
    durationMs: (acc.durationMs ?? 0) + (item.durationMs ?? 0)
  }),
  { total: 0, passed: 0, failed: 0, skipped: 0, durationMs: 0 }
);
const hasAnySuite = suites.some((item) => item.total !== null);

// --- Покрытие ---

const pythonTotals = readJson(`${REPORTS}/coverage-python.json`)?.totals ?? null;
const domainTotals = readJson("coverage/coverage-summary.json")?.total ?? null;
const webTotals = readJson(`${REPORTS}/coverage-web/coverage-summary.json`)?.total ?? null;

const coverage = {
  python: pythonTotals
    ? {
        linesPct: percent(pythonTotals.covered_lines, pythonTotals.num_statements),
        branchesPct: percent(pythonTotals.covered_branches, pythonTotals.num_branches),
        coveredLines: pythonTotals.covered_lines ?? null,
        totalLines: pythonTotals.num_statements ?? null
      }
    : null,
  domain: domainTotals
    ? {
        linesPct: round(domainTotals.lines?.pct),
        branchesPct: round(domainTotals.branches?.pct),
        coveredLines: domainTotals.lines?.covered ?? null,
        totalLines: domainTotals.lines?.total ?? null
      }
    : null,
  web: webTotals
    ? {
        linesPct: round(webTotals.lines?.pct),
        branchesPct: round(webTotals.branches?.pct),
        coveredLines: webTotals.lines?.covered ?? null,
        totalLines: webTotals.lines?.total ?? null
      }
    : null
};

const failures = suites.flatMap((item) =>
  item.failures.map((failure) => ({ suite: item.id, ...failure }))
);

const traceability = readJson(`${REPORTS}/traceability.json`);

const report = {
  generatedAt: new Date().toISOString(),
  suites,
  totals: hasAnySuite ? totals : null,
  coverage,
  failures,
  traceability: traceability
    ? {
        total: traceability.total ?? null,
        covered: traceability.covered ?? null,
        requirements: traceability.requirements ?? []
      }
    : null
};

writeFileSync(`${REPORTS}/test-report.json`, `${JSON.stringify(report, null, 2)}\n`);

// --- Markdown ---

const fmt = (value) => (value === null || value === undefined ? "нет данных" : String(value));
const seconds = (ms) => (ms === null || ms === undefined ? "—" : (ms / 1000).toFixed(1));
const cov = (value) => (value === null || value === undefined ? "—" : `${value}%`);

const md = [];
md.push("# Сводный отчёт о тестировании");
md.push("");
md.push(`Сформирован: ${report.generatedAt.replace("T", " ").slice(0, 19)} UTC`);
md.push("");
md.push("## Сводка");
md.push("");
md.push("| Показатель | Значение |");
md.push("| --- | --- |");
md.push(`| Всего тестов | ${fmt(report.totals?.total)} |`);
md.push(`| Пройдено | ${fmt(report.totals?.passed)} |`);
md.push(`| Упало | ${fmt(report.totals?.failed)} |`);
md.push(`| Пропущено | ${fmt(report.totals?.skipped)} |`);
md.push(`| Время выполнения, с | ${seconds(report.totals?.durationMs)} |`);
md.push("");
md.push("## Наборы тестов");
md.push("");
md.push("| Набор | Всего | Пройдено | Упало | Пропущено | Время, с | Отчёт |");
md.push("| --- | --- | --- | --- | --- | --- | --- |");
for (const item of suites) {
  md.push(
    `| ${item.title} | ${fmt(item.total)} | ${fmt(item.passed)} | ${fmt(item.failed)} | ${fmt(item.skipped)} | ${seconds(item.durationMs)} | \`${item.report}\` |`
  );
}
md.push("");
md.push("## Покрытие кода");
md.push("");
md.push("| Часть | Строки, % | Ветви, % | Покрыто строк |");
md.push("| --- | --- | --- | --- |");
for (const [title, part] of [
  ["Python (backend)", coverage.python],
  ["Domain TypeScript", coverage.domain],
  ["Web (frontend)", coverage.web]
]) {
  md.push(
    `| ${title} | ${cov(part?.linesPct)} | ${cov(part?.branchesPct)} | ${part?.coveredLines ?? "—"} из ${part?.totalLines ?? "—"} |`
  );
}
md.push("");
md.push("## Трассируемость требований");
md.push("");
if (report.traceability) {
  md.push(
    `Покрыто требований: **${fmt(report.traceability.covered)} из ${fmt(report.traceability.total)}** (подробно — \`docs/test-traceability.md\`).`
  );
  md.push("");
  md.push("| Требование | Задача | Тесты | Статус |");
  md.push("| --- | --- | --- | --- |");
  for (const item of report.traceability.requirements) {
    md.push(
      `| ${item.id} | ${item.task} | ${(item.tests ?? []).join(", ") || "—"} | ${item.status} |`
    );
  }
} else {
  md.push(
    "Проверка трассируемости не запускалась (`node scripts/reports/check-traceability.mjs`)."
  );
}
md.push("");
md.push("## Упавшие тесты");
md.push("");
if (failures.length === 0) {
  md.push("Упавших тестов нет.");
} else {
  for (const failure of failures) {
    md.push(`- **${failure.suite}**: ${failure.name} — ${failure.message.replace(/\s+/g, " ")}`);
  }
}
md.push("");
md.push("## HTML-отчёты");
md.push("");
md.push("- [Сводный отчёт](test-report.html)");
md.push("- [Покрытие Python](htmlcov-python/index.html)");
md.push("- [Покрытие Web](coverage-web/index.html)");
md.push("- [Покрытие Domain TS](../coverage/index.html)");
md.push("- [Playwright E2E](playwright/html/index.html)");
md.push("");
writeFileSync(`${REPORTS}/test-report.md`, `${md.join("\n")}\n`);

// --- HTML ---

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const suiteRows = suites
  .map(
    (item) =>
      `<tr><td>${escapeHtml(item.title)}</td><td>${fmt(item.total)}</td><td>${fmt(item.passed)}</td><td class="${(item.failed ?? 0) > 0 ? "bad" : ""}">${fmt(item.failed)}</td><td>${fmt(item.skipped)}</td><td>${seconds(item.durationMs)}</td><td><code>${escapeHtml(item.report)}</code></td></tr>`
  )
  .join("\n");

const coverageRows = [
  ["Python (backend)", coverage.python],
  ["Domain TypeScript", coverage.domain],
  ["Web (frontend)", coverage.web]
]
  .map(
    ([title, part]) =>
      `<tr><td>${escapeHtml(title)}</td><td>${cov(part?.linesPct)}</td><td>${cov(part?.branchesPct)}</td><td>${part?.coveredLines ?? "—"} из ${part?.totalLines ?? "—"}</td></tr>`
  )
  .join("\n");

const failureBlock =
  failures.length === 0
    ? '<p class="ok">Упавших тестов нет.</p>'
    : `<ul>${failures
        .map(
          (failure) =>
            `<li><b>${escapeHtml(failure.suite)}</b>: ${escapeHtml(failure.name)} — ${escapeHtml(failure.message.replace(/\s+/g, " "))}</li>`
        )
        .join("")}</ul>`;

const traceabilityBlock = report.traceability
  ? `<p class="ok"><b>${fmt(report.traceability.covered)} из ${fmt(report.traceability.total)}</b> требований покрыто тестами (см. <code>docs/test-traceability.md</code>).</p>
  <table>
    <thead><tr><th>Требование</th><th>Задача</th><th>Тесты</th><th>Статус</th></tr></thead>
    <tbody>
${report.traceability.requirements
  .map(
    (item) =>
      `<tr><td>${escapeHtml(item.id)}</td><td>${escapeHtml(item.task)}</td><td>${escapeHtml((item.tests ?? []).join(", ") || "—")}</td><td class="${item.status === "covered" ? "ok" : "bad"}">${escapeHtml(item.status)}</td></tr>`
  )
  .join("\n")}
    </tbody>
  </table>`
  : "<p>Проверка трассируемости не запускалась.</p>";

const html = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Сводный отчёт о тестировании — Rendezvous</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 32px; font-family: "Segoe UI", system-ui, sans-serif; background: #fdf7f2; color: #2f2a26; }
  main { max-width: 960px; margin: 0 auto; }
  h1 { font-size: 28px; margin: 0 0 4px; }
  h2 { font-size: 20px; margin: 28px 0 10px; }
  .muted { color: #7d6f64; font-size: 13px; margin: 0 0 8px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 14px 0; }
  .card { background: #fff; border: 1px solid #ecdfd4; border-radius: 12px; padding: 14px 16px; }
  .card span { display: block; font-size: 12px; color: #7d6f64; text-transform: uppercase; letter-spacing: .04em; }
  .card b { font-size: 26px; font-weight: 600; color: #c4795a; }
  table { border-collapse: collapse; width: 100%; background: #fff; border: 1px solid #ecdfd4; border-radius: 12px; overflow: hidden; font-size: 14px; }
  th, td { padding: 9px 12px; text-align: left; border-bottom: 1px solid #f1e7de; }
  th { background: #fbf0e7; font-weight: 600; }
  tr:last-child td { border-bottom: none; }
  .bad { color: #b3261e; font-weight: 600; }
  .ok { color: #2e7d32; }
  code { background: #fbf0e7; padding: 1px 5px; border-radius: 5px; font-size: 12px; }
  a { color: #a9603f; }
  ul.links { padding-left: 18px; line-height: 1.7; }
</style>
</head>
<body>
<main>
  <h1>Сводный отчёт о тестировании</h1>
  <p class="muted">Rendezvous · сформирован ${escapeHtml(report.generatedAt.replace("T", " ").slice(0, 19))} UTC</p>

  <div class="cards">
    <div class="card"><span>Всего тестов</span><b>${fmt(report.totals?.total)}</b></div>
    <div class="card"><span>Пройдено</span><b>${fmt(report.totals?.passed)}</b></div>
    <div class="card"><span>Упало</span><b>${fmt(report.totals?.failed)}</b></div>
    <div class="card"><span>Пропущено</span><b>${fmt(report.totals?.skipped)}</b></div>
    <div class="card"><span>Время, с</span><b>${seconds(report.totals?.durationMs)}</b></div>
  </div>

  <h2>Наборы тестов</h2>
  <table>
    <thead><tr><th>Набор</th><th>Всего</th><th>Пройдено</th><th>Упало</th><th>Пропущено</th><th>Время, с</th><th>Отчёт</th></tr></thead>
    <tbody>
${suiteRows}
    </tbody>
  </table>

  <h2>Покрытие кода</h2>
  <table>
    <thead><tr><th>Часть</th><th>Строки, %</th><th>Ветви, %</th><th>Покрыто строк</th></tr></thead>
    <tbody>
${coverageRows}
    </tbody>
  </table>

  <h2>Трассируемость требований</h2>
  ${traceabilityBlock}

  <h2>Упавшие тесты</h2>
  ${failureBlock}

  <h2>HTML-отчёты</h2>
  <ul class="links">
    <li><a href="htmlcov-python/index.html">Покрытие Python (pytest-cov)</a></li>
    <li><a href="coverage-web/index.html">Покрытие Web (Vitest)</a></li>
    <li><a href="../coverage/index.html">Покрытие Domain TS (Vitest)</a></li>
    <li><a href="playwright/html/index.html">Playwright E2E</a></li>
  </ul>
</main>
</body>
</html>
`;

writeFileSync(`${REPORTS}/test-report.html`, html);

console.log(
  [
    `Всего тестов: ${fmt(report.totals?.total)} (пройдено ${fmt(report.totals?.passed)}, упало ${fmt(report.totals?.failed)})`,
    `Наборы: ${suites.map((item) => `${item.id}=${fmt(item.total)}`).join(", ")}`,
    `Покрытие строк: Python ${cov(coverage.python?.linesPct)}, Domain ${cov(coverage.domain?.linesPct)}, Web ${cov(coverage.web?.linesPct)}`,
    "Отчёт: reports/test-report.html"
  ].join("\n")
);
