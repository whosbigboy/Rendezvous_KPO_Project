import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

/**
 * E2E-тесты идут против реального стека (nginx + FastAPI + PostgreSQL).
 * Поднять окружение: npm run e2e:up, затем npm run e2e.
 */
export default defineConfig({
  testDir: "e2e",
  outputDir: "reports/playwright/artifacts",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  globalSetup: "./e2e/global-setup.ts",
  reporter: [
    ["list"],
    ["html", { outputFolder: "reports/playwright/html", open: "never" }],
    ["junit", { outputFile: "reports/playwright/results.xml" }]
  ],
  use: {
    baseURL,
    locale: "ru-RU",
    viewport: { width: 1440, height: 900 },
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        locale: "ru-RU"
      }
    }
  ]
});
