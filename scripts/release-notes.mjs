import { execFileSync } from "node:child_process";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const tag = process.argv[2] ?? process.env.GITHUB_REF_NAME;
if (!tag) {
  console.error("Usage: node scripts/release-notes.mjs <tag>");
  process.exit(1);
}

const SECTION_TITLES = {
  feat: "Новые возможности",
  fix: "Исправления",
  perf: "Производительность",
  refactor: "Рефакторинг",
  docs: "Документация",
  test: "Тесты",
  ci: "CI/CD",
  build: "Сборка",
  chore: "Обслуживание",
  style: "Стиль кода",
  revert: "Откаты"
};
const SECTION_ORDER = Object.keys(SECTION_TITLES);

let previousTag = "";
const tagExists = (() => {
  try {
    git("rev-parse", "--verify", `${tag}^{commit}`);
    return true;
  } catch {
    return false;
  }
})();
const target = tagExists ? tag : "HEAD";

try {
  const tags = git("tag", "--sort=-creatordate")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const index = tags.indexOf(tag);
  if (index >= 0) previousTag = tags[index + 1] ?? "";
} catch (error) {
  console.warn("Unable to read tags:", error.message);
}

const range = previousTag ? `${previousTag}..${target}` : target;
let commits = [];
try {
  commits = git("log", "--no-merges", "--pretty=format:%h%x09%s", range)
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash, subject] = line.split("\t");
      const match = /^(?<type>[a-z]+)(?:\((?<scope>[^)]*)\))?!?:\s*(?<text>.*)$/.exec(
        subject ?? ""
      );
      return {
        hash,
        subject: subject ?? "",
        type: match?.groups?.type ?? "chore",
        scope: match?.groups?.scope ?? "",
        text: match?.groups?.text ?? subject ?? ""
      };
    });
} catch (error) {
  console.warn("Unable to read commits:", error.message);
}

const groups = new Map(SECTION_ORDER.map((type) => [type, []]));
for (const commit of commits) {
  const bucket = groups.get(commit.type) ?? groups.get("chore");
  bucket.push(commit);
}

const repository = (() => {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  try {
    const url = git("remote", "get-url", "origin");
    const match = /github\.com[:/](?<owner>[^/]+)\/(?<repo>[^/.]+)(?:\.git)?$/.exec(url);
    if (match?.groups) return `${match.groups.owner}/${match.groups.repo}`;
  } catch {
    // В локальной копии без remote ссылка не нужна.
  }
  return "";
})();
const compareUrl = previousTag
  ? `https://github.com/${repository}/compare/${previousTag}...${tag}`
  : `https://github.com/${repository}/releases/tag/${tag}`;
const date = new Date().toISOString().slice(0, 10);

const lines = [
  `## Релиз ${tag}`,
  "",
  `Дата: ${date}. Коммитов в релизе: ${commits.length}.`,
  previousTag ? `Предыдущая версия: ${previousTag}.` : "Первый релиз проекта.",
  ""
];

for (const type of SECTION_ORDER) {
  const items = groups.get(type);
  if (!items || items.length === 0) continue;
  lines.push(`### ${SECTION_TITLES[type]}`, "");
  for (const item of items) {
    const scope = item.scope ? `**${item.scope}:** ` : "";
    lines.push(`- ${scope}${item.text} (\`${item.hash}\`)`);
  }
  lines.push("");
}

lines.push(`**Полный список изменений:** ${compareUrl}`, "");

console.log(lines.join("\n"));
