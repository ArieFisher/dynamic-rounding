---
id: numbers-in-text
branch_prefix: refactor
depends_on: [detect]
plan_version: 1
---

## Goal

The refactor skill has run in `full` mode on `chrome-extension/lib/dr-number/numbers-in-text.js`, as "How a task runs the refactor skill" in `sprint.md` states, and the pull request holds every Group A cleanup the pass made and kept.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The first `refactor:` commit on the branch names `chrome-extension/lib/dr-number/numbers-in-text.js`.
- When the task changes the plugin library, `claude plugin validate --strict claude-code-plugin` and `claude plugin test claude-code-plugin` pass under the newest Claude Code, reported under `## Tested`: `chrome-extension/lib/dr-number/numbers-in-text.js` is a shared library file the Sheets build writes into the Sheets library and the plugin library.
