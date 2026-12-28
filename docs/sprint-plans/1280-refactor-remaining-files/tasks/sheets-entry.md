---
id: sheets-entry
branch_prefix: refactor
depends_on: [rounding]
agent: claude
plan_version: 1
---

## Goal

The refactor skill has run in `full` mode on `js/src/entry.js`, as "How a task runs the refactor skill" in `sprint.md` states, and the pull request holds every Group A cleanup the pass made and kept. When the pass keeps no cleanup, the task ends with a no-change result. Nothing a user can see changes.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- When the pass keeps a cleanup, the first `refactor:` commit on the branch names `js/src/entry.js`.
- The doc comment over `ROUND_DYNAMIC` in `js/src/entry.js`, its `[VERSION]` line included, is the same as on `main`, because Google Sheets shows that text in the help card.
