import { existsSync, readFileSync } from "node:fs";

import { runPython } from "./python-runner.mjs";

const NAME = String.raw`[A-Za-z_$][\w$]*`;
const METHOD_START = new RegExp(
  String.raw`^\s*(?:export\s+)?(?:async\s+)?(?:function\s+)?(?:public\s+|private\s+|protected\s+|static\s+|readonly\s+|override\s+)*(?:get\s+|set\s+)?(${NAME})\s*\([^)]*\)\s*(?::\s*[^={;]+)?\{\s*$`
);
const ARROW_START = new RegExp(
  String.raw`^\s*(?:export\s+)?const\s+(${NAME})\s*=\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{\s*$`
);
const KEYWORDS = new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "else",
  "return",
  "function",
  "do",
  "try",
  "new",
  "typeof",
  "constructor"
]);
const DECISION = /\b(?:if|for|while|case|catch)\b|&&|\|\|/g;

const stripNoise = (line) =>
  line
    .replace(/\/\/.*$/, "")
    .replace(/`(?:[^`\\]|\\.)*`/g, '""')
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\]|\\.)*'/g, '""');

/**
 * Оценка цикломатической сложности TS-функций: поиск объявления функции,
 * затем подсчёт решающих конструкций внутри её тела по балансу скобок.
 */
export function analyseTypeScript(files) {
  const functions = [];

  for (const file of files) {
    if (!existsSync(file)) continue;
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const clean = stripNoise(lines[index]);
      const arrow = ARROW_START.exec(clean);
      const method = METHOD_START.exec(clean);
      const match = arrow ?? method;
      if (!match) continue;

      const name = match[1];
      if (!arrow && KEYWORDS.has(name)) continue;

      let depth = 0;
      let complexity = 1;
      let started = false;
      let endLine = index;

      for (let cursor = index; cursor < lines.length; cursor += 1) {
        const body = stripNoise(lines[cursor]);
        complexity += (body.match(DECISION) ?? []).length;
        for (const character of body) {
          if (character === "{") {
            depth += 1;
            started = true;
          } else if (character === "}") {
            depth -= 1;
          }
        }
        if (started && depth <= 0) {
          endLine = cursor;
          break;
        }
      }

      functions.push({
        file: file.replace(/\\/g, "/"),
        name,
        complexity,
        lines: endLine - index + 1
      });
      index = endLine;
    }
  }

  return summarise(functions, "ts");
}

/** Python-сложность берётся из Radon — он работает по AST и точнее эвристики. */
export function analysePython(reportFile = "reports/complexity-python.json") {
  try {
    let payload;
    if (existsSync(reportFile)) {
      payload = JSON.parse(readFileSync(reportFile, "utf8"));
    } else {
      payload = JSON.parse(runPython(["-m", "radon", "cc", "backend/app", "-j"]));
    }
    const blocks = Array.isArray(payload) ? [] : Object.entries(payload);
    const functions = [];
    for (const [file, items] of blocks) {
      for (const item of items) {
        if (item.type !== "function" && item.type !== "method") continue;
        functions.push({
          file: String(file).replace(/\\/g, "/"),
          name: item.name,
          complexity: item.complexity
        });
      }
    }
    return summarise(functions, "python");
  } catch (error) {
    return {
      language: "python",
      functions: 0,
      total: null,
      max: null,
      average: null,
      error: error.message.split("\n")[0],
      worst: []
    };
  }
}

const summarise = (functions, language) => {
  if (functions.length === 0) {
    return { language, functions: 0, total: 0, max: 0, average: 0, worst: [] };
  }
  const total = functions.reduce((sum, item) => sum + item.complexity, 0);
  const worst = [...functions]
    .sort((left, right) => right.complexity - left.complexity)
    .slice(0, 5)
    .map((item) => ({ function: item.name, file: item.file, complexity: item.complexity }));
  return {
    language,
    functions: functions.length,
    total,
    max: Math.max(...functions.map((item) => item.complexity)),
    average: Number((total / functions.length).toFixed(2)),
    worst
  };
};

export function complexityMetrics(sources) {
  const ts = analyseTypeScript(sources.typescript.paths);
  const python = analysePython();
  const functions = ts.functions + python.functions;
  const total = (ts.total ?? 0) + (python.total ?? 0);
  return {
    ts,
    python,
    combined: {
      functions,
      total,
      max: Math.max(ts.max ?? 0, python.max ?? 0),
      average: functions > 0 ? Number((total / functions).toFixed(2)) : 0,
      perKloc: sources.lines > 0 ? Number((total / (sources.lines / 1000)).toFixed(1)) : null
    }
  };
}
