import { execFileSync } from "node:child_process";

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const safe = (callback, fallback = null) => {
  try {
    return callback();
  } catch {
    return fallback;
  }
};

const commitSizes = () => {
  const output = safe(() => git("log", "--pretty=format:%H", "--numstat"), "");
  const sizes = new Map();
  let current = null;
  for (const line of output.split("\n")) {
    if (/^[0-9a-f]{40}$/.test(line.trim())) {
      current = line.trim();
      sizes.set(current, 0);
      continue;
    }
    const match = /^(\d+)\t(\d+)\t(.+)$/.exec(line);
    if (match && current && !/(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(match[3])) {
      sizes.set(current, sizes.get(current) + Number(match[1]) + Number(match[2]));
    }
  }
  return [...sizes.values()];
};

const branchLifetimes = () => {
  const merges = safe(() => git("log", "--merges", "--format=%H\t%ct\t%s"), "");
  const lifetimes = [];
  const mergedBranches = [];

  for (const line of merges.split("\n").filter(Boolean)) {
    const [hash, timestamp, ...subjectParts] = line.split("\t");
    const subject = subjectParts.join("\t");
    const match = /^Merge branch '([^']+)'/.exec(subject);
    if (!match) continue;
    mergedBranches.push(match[1]);
    const base = safe(() => git("merge-base", `${hash}^1`, `${hash}^2`));
    if (!base) continue;
    const baseTimestamp = Number(safe(() => git("log", "-1", "--format=%ct", base), 0));
    if (!baseTimestamp) continue;
    lifetimes.push((Number(timestamp) - baseTimestamp) / 3600);
  }

  return { mergedBranches, lifetimes };
};

/**
 * Метрики процесса разработки из истории Git.
 * Время жизни ветки = время от точки ветвления (merge-base) до merge-коммита.
 */
export function gitMetrics() {
  const commits = Number(safe(() => git("rev-list", "--count", "HEAD"), 0));
  const mergeCommits = Number(safe(() => git("rev-list", "--count", "--merges", "HEAD"), 0));
  const sizes = commitSizes();
  const { mergedBranches, lifetimes } = branchLifetimes();

  const firstTimestamp = Number(safe(() => git("log", "--reverse", "--format=%ct", "-1"), 0));
  const lastTimestamp = Number(safe(() => git("log", "-1", "--format=%ct"), 0));
  const spanDays = Math.max((lastTimestamp - firstTimestamp) / 86400, 0);
  const spanWeeks = Math.max(spanDays / 7, 1);

  const round = (value) => Number(value.toFixed(2));

  return {
    branch: safe(() => git("rev-parse", "--abbrev-ref", "HEAD"), "unknown"),
    headCommit: safe(() => git("rev-parse", "--short", "HEAD"), ""),
    commits,
    mergeCommits,
    mergedBranches: mergedBranches.length,
    mergedBranchNames: mergedBranches,
    commitsPerDay: round(commits / Math.max(spanDays, 1)),
    commitsPerWeek: spanDays >= 7 ? round(commits / spanWeeks) : null,
    historySpanDays: round(spanDays),
    averageCommitLines: sizes.length
      ? Math.round(sizes.reduce((sum, size) => sum + size, 0) / sizes.length)
      : 0,
    maxCommitLines: sizes.length ? Math.max(...sizes) : 0,
    averageBranchLifetimeHours: lifetimes.length
      ? round(lifetimes.reduce((sum, hours) => sum + hours, 0) / lifetimes.length)
      : null
  };
}
