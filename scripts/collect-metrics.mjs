import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const sourceRoot = "src";
const sourceFiles = [];
const visit = (directory) => {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) visit(path);
    else if (path.endsWith(".ts")) sourceFiles.push(path);
  }
};
visit(sourceRoot);

const source = sourceFiles.map((path) => readFileSync(path, "utf8")).join("\n");
const sourceLines = source.split(/\r?\n/).filter((line) => line.trim()).length;
const cyclomaticComplexity =
  1 + (source.match(/\b(if|for|while|case|catch)\b|&&|\|\|/g) ?? []).length;
const testFiles = sourceFiles.filter((path) => path.endsWith(".test.ts")).length;
let commitCount = 0;
try {
  commitCount = Number(
    execFileSync("git", ["rev-list", "--count", "HEAD"], { encoding: "utf8" }).trim()
  );
} catch (error) {
  console.warn("Git metrics unavailable:", error.message);
}

let lintErrors = null;
let lintWarnings = null;
if (existsSync("reports/eslint.json")) {
  const lintResults = JSON.parse(readFileSync("reports/eslint.json", "utf8"));
  lintErrors = lintResults.reduce((total, result) => total + result.errorCount, 0);
  lintWarnings = lintResults.reduce((total, result) => total + result.warningCount, 0);
}

let coverageLinesPercent = null;
if (existsSync("coverage/coverage-summary.json")) {
  const coverage = JSON.parse(readFileSync("coverage/coverage-summary.json", "utf8"));
  coverageLinesPercent = coverage.total.lines.pct;
}

const metrics = {
  measuredAt: new Date().toISOString(),
  sourceFiles: sourceFiles.length,
  sourceLines,
  estimatedCyclomaticComplexity: cyclomaticComplexity,
  testFiles,
  lintErrors,
  lintWarnings,
  coverageLinesPercent,
  commitCount
};

mkdirSync("reports", { recursive: true });
writeFileSync("reports/metrics.json", `${JSON.stringify(metrics, null, 2)}\n`);
console.log(metrics);
