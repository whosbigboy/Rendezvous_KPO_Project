/**
 * Метрики, которые доступны только через GitHub API:
 * активность ревью (pull request) и стабильность CI/CD (запуски workflow).
 * Без токена возвращаются null — это ожидаемо для локального запуска.
 */
export async function githubMetrics() {
  const token = process.env.GITHUB_TOKEN;
  const repository = process.env.GITHUB_REPOSITORY;

  const empty = {
    review: {
      openPullRequests: null,
      mergedPullRequests: null,
      closedPullRequests: null,
      total: null
    },
    pipeline: { runs: null, successRatePct: null, averageDurationMs: null, lastConclusion: null }
  };

  if (!token || !repository) return empty;

  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "rendezvous-metrics"
  };
  const api = `https://api.github.com/repos/${repository}`;

  const fetchJson = async (url) => {
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
    return response.json();
  };

  try {
    const pulls = await fetchJson(`${api}/pulls?state=all&per_page=100`);
    const openPullRequests = pulls.filter((pull) => pull.state === "open").length;
    const mergedPullRequests = pulls.filter((pull) => pull.merged_at).length;

    const runsPayload = await fetchJson(`${api}/actions/runs?per_page=30`);
    const runs = runsPayload.workflow_runs ?? [];
    const completed = runs.filter((run) => run.conclusion !== null);
    const successful = completed.filter((run) => run.conclusion === "success");
    const durations = completed
      .map((run) => new Date(run.updated_at) - new Date(run.run_started_at))
      .filter((duration) => Number.isFinite(duration) && duration > 0);

    return {
      review: {
        openPullRequests,
        mergedPullRequests,
        closedPullRequests: pulls.length - openPullRequests - mergedPullRequests,
        total: pulls.length
      },
      pipeline: {
        runs: completed.length,
        successRatePct: completed.length
          ? Number(((successful.length / completed.length) * 100).toFixed(1))
          : null,
        averageDurationMs: durations.length
          ? Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length)
          : null,
        lastConclusion: runs[0]?.conclusion ?? null
      }
    };
  } catch (error) {
    console.warn("GitHub metrics are unavailable:", error.message);
    return empty;
  }
}
