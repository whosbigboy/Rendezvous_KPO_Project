import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

/**
 * Единая точка входа для всех наборов тестов и сводного отчёта.
 * Шаги выполняются последовательно; падение одного не останавливает остальные,
 * чтобы отчёт собрал максимум данных. Флаг --no-e2e пропускает подъём стека и Playwright.
 */
const skipE2e = process.argv.includes("--no-e2e");
const shell = process.platform === "win32";

mkdirSync("reports", { recursive: true });

const steps = [];

const run = (name, command, args) => {
  console.log(`\n> ${name}: ${command} ${args.join(" ")}`);
  const started = Date.now();
  const result = spawnSync(command, args, { stdio: "inherit", shell });
  const status = result.status === 0 ? "passed" : "failed";
  steps.push({ name, status, durationMs: Date.now() - started });
  return status;
};

run("backend", "node", ["scripts/run-backend-tests.mjs"]);
run("domain-ts", "npm", ["run", "test:coverage"]);
run("web", "npm", ["run", "test:web:coverage"]);

if (skipE2e) {
  console.log("\n> E2E: пропущено (--no-e2e)");
} else {
  const up = run("e2e:up", "npm", ["run", "e2e:up"]);
  if (up === "passed") {
    run("e2e", "npx", ["playwright", "test"]);
  } else {
    console.error("\n> E2E: стек не поднялся, тесты Playwright пропущены");
    steps.push({ name: "e2e", status: "failed", durationMs: 0 });
  }
  run("e2e:down", "npm", ["run", "e2e:down"]);
}

run("traceability", "node", ["scripts/reports/check-traceability.mjs"]);
run("aggregate", "node", ["scripts/reports/aggregate.mjs"]);

const failed = steps.filter((step) => step.status !== "passed");
console.log("\nИтог прогона:");
for (const step of steps) {
  const mark = step.status === "passed" ? "OK  " : "FAIL";
  console.log(`  ${mark} ${step.name.padEnd(10)} ${(step.durationMs / 1000).toFixed(1)} с`);
}
console.log(`  Отчёт: reports/test-report.html`);

if (failed.length > 0) {
  console.error(`\nУпали шаги: ${failed.map((step) => step.name).join(", ")}`);
  process.exit(1);
}
