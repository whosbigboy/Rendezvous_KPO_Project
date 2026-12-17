module.exports = {
  extends: ["@commitlint/config-conventional"],
  // Merge-коммиты создаются GitHub и не подчиняются Conventional Commits.
  ignores: [(message) => /^Merge (branch|pull request|remote-tracking)/.test(message)],
  rules: {
    "header-max-length": [2, "always", 100],
    "body-max-line-length": [1, "always", 120],
    "subject-case": [2, "never", ["sentence-case", "start-case", "pascal-case", "upper-case"]],
    "type-enum": [
      2,
      "always",
      ["feat", "fix", "docs", "style", "refactor", "perf", "test", "build", "ci", "chore", "revert"]
    ],
    "scope-enum": [
      2,
      "always",
      [
        "api",
        "backend",
        "frontend",
        "domain",
        "ci",
        "repo",
        "docs",
        "release",
        "metrics",
        "reports",
        "tests",
        "e2e",
        "deps",
        "docker",
        "infra"
      ]
    ]
  }
};
