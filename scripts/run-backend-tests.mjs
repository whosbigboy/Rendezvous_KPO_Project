import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

import { runPython } from "./metrics/python-runner.mjs";

mkdirSync("reports", { recursive: true });

const steps = [
  {
    name: "ruff check",
    args: [
      "-m",
      "ruff",
      "check",
      "app",
      "tests",
      "--output-format=json",
      "--output-file=../reports/ruff.json"
    ]
  },
  {
    name: "radon cc",
    args: ["-m", "radon", "cc", "app", "-j", "-O", "../reports/complexity-python.json"]
  },
  { name: "ruff format --check", args: ["-m", "ruff", "format", "--check", "app", "tests"] },
  {
    name: "pytest",
    args: [
      "-m",
      "pytest",
      "--cov=app",
      "--cov-branch",
      "--cov-report=term-missing",
      "--cov-report=json:../reports/coverage-python.json",
      "--cov-report=xml:../reports/coverage-python.xml",
      "--cov-report=html:../reports/htmlcov-python",
      "--junitxml=../reports/pytest.xml"
    ]
  }
];

for (const step of steps) {
  console.log(`\n> ${step.name}`);
  runPython(step.args, { cwd: "backend", stdio: "inherit" });
}

// Radon с флагом -O печатает отчёт в файл; пустой файл означает ошибку запуска.
const reportPath = "reports/complexity-python.json";
if (!existsSync(reportPath) || readFileSync(reportPath, "utf8").trim() === "") {
  console.warn("Radon report is empty, complexity for Python will be missing");
  writeFileSync(reportPath, "{}\n");
}
