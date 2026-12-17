import { mkdirSync } from "node:fs";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Отчёты web-тестов складываются в общий каталог reports/ в корне проекта.
mkdirSync("../reports", { recursive: true });

// Dev-сервер проксирует /api на backend, поэтому в браузере нет CORS-запросов.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:8000",
      "/health": "http://localhost:8000"
    }
  },
  build: {
    outDir: "dist",
    sourcemap: true
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    reporters: [
      "default",
      ["junit", { outputFile: "../reports/vitest-web.xml" }],
      ["json", { outputFile: "../reports/vitest-web.json" }]
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      reportsDirectory: "../reports/coverage-web",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/main.tsx"],
      thresholds: {
        lines: 85,
        functions: 83,
        branches: 79,
        statements: 85
      }
    }
  }
});
