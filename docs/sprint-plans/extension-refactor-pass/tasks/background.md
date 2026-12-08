---
id: background
branch_prefix: refactor
depends_on: [log-index]
plan_version: 2
---

## Goal

The refactor skill has run in `full` mode on `chrome-extension/background.js`, as "How a task runs the refactor skill" in `sprint.md` states, and the pull request holds every Group A cleanup the pass made and kept.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The first `refactor:` commit on the branch names `chrome-extension/background.js`.
