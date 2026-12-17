import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

/** Открывает сводный HTML-отчёт о тестировании в браузере по умолчанию. */
const report = resolve("reports/test-report.html");

if (!existsSync(report)) {
  console.error("Отчёт не найден: выполните npm run report:test (или npm run test:all).");
  process.exit(1);
}

const [command, args] =
  process.platform === "win32"
    ? ["powershell", ["-NoProfile", "-Command", `Start-Process '${report}'`]]
    : process.platform === "darwin"
      ? ["open", [report]]
      : ["xdg-open", [report]];

const result = spawnSync(command, args, { stdio: "ignore" });
if (result.error) {
  console.error(`Не удалось открыть отчёт: ${result.error.message}`);
  console.log(`Файл отчёта: ${report}`);
  process.exit(1);
}
