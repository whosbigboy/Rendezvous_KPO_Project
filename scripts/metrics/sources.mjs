import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const walk = (directory) => {
  const files = [];
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      if (entry === "__pycache__" || entry === "node_modules") continue;
      files.push(...walk(path));
    } else {
      files.push(path);
    }
  }
  return files;
};

const linesOf = (path) =>
  readFileSync(path, "utf8")
    .split(/\r?\n/)
    .filter((line) => line.trim()).length;

/**
 * Инвентаризация исходников: продуктивный код и тесты по языкам,
 * без пустых строк и без сгенерированных каталогов.
 */
export function inspectSources() {
  const typescript = walk("src").filter(
    (path) => path.endsWith(".ts") && !path.endsWith(".test.ts")
  );
  const typescriptTests = walk("src").filter((path) => path.endsWith(".test.ts"));
  const python = walk("backend/app").filter((path) => path.endsWith(".py"));
  const pythonTests = walk("backend/tests").filter((path) => path.endsWith(".py"));

  const summarize = (files) => ({
    files: files.length,
    lines: files.reduce((total, path) => total + linesOf(path), 0)
  });

  const total = {
    files: typescript.length + python.length,
    lines:
      typescript.reduce((sum, path) => sum + linesOf(path), 0) +
      python.reduce((sum, path) => sum + linesOf(path), 0)
  };
  const testFiles = typescriptTests.length + pythonTests.length;
  const testLines =
    typescriptTests.reduce((sum, path) => sum + linesOf(path), 0) +
    pythonTests.reduce((sum, path) => sum + linesOf(path), 0);

  return {
    files: total.files,
    lines: total.lines,
    testFiles,
    testLines,
    typescript: { ...summarize(typescript), paths: typescript.map((p) => relative(".", p)) },
    python: { ...summarize(python), paths: python.map((p) => relative(".", p)) },
    typescriptTests: typescriptTests.map((p) => relative(".", p)),
    pythonTests: pythonTests.map((p) => relative(".", p))
  };
}
