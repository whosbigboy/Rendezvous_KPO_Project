import { spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

/**
 * Локальный аналог CI-пайплайна: форматирование, линтеры, тесты обеих частей,
 * сборка и метрики. Порядок и состав шагов совпадают с .github/workflows/ci.yml.
 */
mkdirSync("reports", { recursive: true });

const steps = [
  { name: "eslint", command: "npm", args: ["run", "lint:report"] },
  { name: "prettier", command: "npm", args: ["run", "format:check"] },
  { name: "vitest", command: "npm", args: ["run", "test:coverage"] },
  { name: "web", command: "npm", args: ["run", "test:web:coverage"] },
  { name: "tsc", command: "npm", args: ["run", "build"] },
  { name: "backend", command: "node", args: ["scripts/run-backend-tests.mjs"] }
];

const startedAt = Date.now();
const results = [];

for (const step of steps) {
  const stepStart = Date.now();
  const result = spawnSync(step.command, step.args, {
    stdio: "inherit",
    shell: process.platform === "win32"
  });
  results.push({
    name: step.name,
    durationMs: Date.now() - stepStart,
    status: result.status === 0 ? "passed" : "failed"
  });
}

const durationMs = Date.now() - startedAt;
const success = results.every((step) => step.status === "passed");

writeFileSync(
  "reports/pipeline.json",
  `${JSON.stringify(
    {
      startedAt: new Date(startedAt).toISOString(),
      durationMs,
      success,
      steps: results
    },
    null,
    2
  )}\n`
);

const metricsRun = spawnSync("node", ["scripts/collect-metrics.mjs"], {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: { ...process.env, STAGE: process.env.STAGE ?? "local-quality" }
});

const failed = results.filter((step) => step.status === "failed").map((step) => step.name);
if (failed.length > 0) {
  console.error(`\nQuality gate failed in: ${failed.join(", ")}`);
}
process.exit(success && metricsRun.status === 0 ? 0 : 1);
