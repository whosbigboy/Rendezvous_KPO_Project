import { execFileSync } from "node:child_process";

const CANDIDATES =
  process.platform === "win32"
    ? [
        ["py", ["-3.11"]],
        ["python", []],
        ["python3", []]
      ]
    : [
        ["python3", []],
        ["python", []]
      ];

let resolved = null;

/**
 * Ищет интерпретатор Python 3.11+ (на Windows это обычно launcher `py -3.11`,
 * потому что `python` может указывать на другую установку без зависимостей).
 */
export function pythonCommand() {
  if (resolved) return resolved;
  const probe = "import sys; print(sys.version_info[0], sys.version_info[1])";
  for (const [command, prefix] of CANDIDATES) {
    try {
      const output = execFileSync(command, [...prefix, "-c", probe], {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"]
      }).trim();
      const [major, minor] = output.split(" ").map(Number);
      if (major === 3 && minor >= 11) {
        resolved = { command, prefix };
        return resolved;
      }
    } catch {
      // Пробуем следующий вариант.
    }
  }
  return null;
}

export function pythonLabel() {
  const found = pythonCommand();
  return found ? [found.command, ...found.prefix].join(" ") : null;
}

export function runPython(args, options = {}) {
  const python = pythonCommand();
  if (!python) throw new Error("Python 3.11+ is required but was not found");
  return execFileSync(python.command, [...python.prefix, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options
  });
}
