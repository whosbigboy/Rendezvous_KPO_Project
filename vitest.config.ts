import { mkdirSync } from "node:fs";

import { defineConfig } from "vitest/config";

// JSON-отчёт нужен сборщику метрик (количество и длительность тестов).
mkdirSync("reports", { recursive: true });

export default defineConfig({
  test: {
    // Веб-приложение тестируется своим Vitest внутри frontend/, E2E — в Playwright.
    include: ["src/**/*.test.ts"],
    exclude: ["frontend/**", "e2e/**", "node_modules/**", "dist/**"],
    reporters: ["default", "json"],
    outputFile: { json: "reports/vitest.json" },
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      include: ["src/**/*.ts"],
      exclude: ["**/*.test.ts"],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 70,
        statements: 80
      }
    }
  }
});
