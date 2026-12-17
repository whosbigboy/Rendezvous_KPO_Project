import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Проверка трассируемости «требование → тест»: каждый файл из
 * docs/test-traceability.json должен существовать, а каждый ID теста —
 * встречаться в собранных отчётах (pytest, Vitest web, Playwright).
 * Результат пишется в reports/traceability.json для сводного отчёта.
 */

const DOC = "docs/test-traceability.json";
const decode = (value) =>
  value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

if (!existsSync(DOC)) {
  console.error(`Не найден ${DOC}`);
  process.exit(1);
}
const doc = JSON.parse(readFileSync(DOC, "utf8"));

/** Имена тестов из JUnit-отчётов и JSON-отчёта Vitest (в нижнем регистре). */
function collectTestNames() {
  const names = [];
  const readXmlCases = (path) => {
    if (!existsSync(path)) return;
    const xml = readFileSync(path, "utf8");
    for (const match of xml.matchAll(/<testcase\b([^>]*)>/g)) {
      const attrs = Object.fromEntries(
        [...match[1].matchAll(/([A-Za-z_][\w:-]*)="([^"]*)"/g)].map((pair) => [
          pair[1],
          decode(pair[2])
        ])
      );
      names.push(`${attrs.classname ?? ""} ${attrs.name ?? ""}`);
    }
  };
  readXmlCases("reports/pytest.xml");
  readXmlCases("reports/vitest-web.xml");
  readXmlCases("reports/playwright/results.xml");

  for (const jsonPath of ["reports/vitest.json", "reports/vitest-web.json"]) {
    if (!existsSync(jsonPath)) continue;
    try {
      const report = JSON.parse(readFileSync(jsonPath, "utf8"));
      for (const file of report.testResults ?? []) {
        names.push(file.name ?? "");
        for (const test of file.assertionResults ?? []) {
          names.push(`${test.fullName ?? ""} ${test.title ?? ""}`);
        }
      }
    } catch (error) {
      console.warn(`Cannot parse ${jsonPath}: ${error.message}`);
    }
  }

  return names.map((name) => name.toLowerCase());
}

const names = collectTestNames();
const idMatches = (id) => {
  const lower = id.toLowerCase();
  const variants = [lower, lower.replace("-", "_"), lower.replace("-", "")];
  return names.some((name) => variants.some((variant) => name.includes(variant)));
};

const problems = [];
const results = [];

for (const requirement of doc.requirements ?? []) {
  const files = requirement.files ?? [];
  const tests = requirement.tests ?? [];
  const missingFiles = files.filter((file) => !existsSync(file));
  const missingTests = tests.filter((id) => !idMatches(id));

  if (missingFiles.length > 0) {
    problems.push(`${requirement.id}: не найдены файлы ${missingFiles.join(", ")}`);
  }
  if (missingTests.length > 0) {
    problems.push(`${requirement.id}: не найдены тесты ${missingTests.join(", ")}`);
  }
  const verified = missingFiles.length === 0 && missingTests.length === 0;
  if (requirement.status === "covered" && !verified) {
    problems.push(`${requirement.id}: статус covered не подтверждён`);
  }
  results.push({
    id: requirement.id,
    task: requirement.task,
    status:
      verified && requirement.status === "covered" ? "covered" : (requirement.status ?? "partial"),
    tests,
    files
  });
}

const covered = results.filter((item) => item.status === "covered").length;
const summary = {
  generatedAt: new Date().toISOString(),
  total: results.length,
  covered,
  requirements: results
};

mkdirSync("reports", { recursive: true });
writeFileSync("reports/traceability.json", `${JSON.stringify(summary, null, 2)}\n`);

if (problems.length > 0) {
  console.error("Трассируемость не подтверждена:");
  for (const problem of problems) console.error(`  - ${problem}`);
  if (names.length === 0) {
    console.error("  Отчёты о тестах не найдены: сначала выполните npm run test:all.");
  }
  process.exit(1);
}

console.log(`Трассируемость: ${covered}/${results.length} требований покрыто`);
