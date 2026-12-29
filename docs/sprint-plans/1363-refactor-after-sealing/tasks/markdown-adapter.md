---
id: markdown-adapter
branch_prefix: refactor
agent: claude
plan_version: 1
---

## Goal

The refactor skill has run in `full` mode on `claude-code-plugin/hooks/markdown-adapter.js`, as "How a task runs the refactor skill" in `sprint.md` states, and the pull request holds every Group A cleanup the pass made and kept. When the pass keeps no cleanup, the task ends with a no-change result. Nothing a user can see changes.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- When the pass keeps a cleanup, the first `refactor:` commit on the branch names `claude-code-plugin/hooks/markdown-adapter.js`.
- `claude plugin validate --strict claude-code-plugin` passes.
