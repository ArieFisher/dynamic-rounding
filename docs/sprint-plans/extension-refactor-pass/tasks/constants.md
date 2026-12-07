---
id: constants
branch_prefix: refactor
depends_on: [log-index]
plan_version: 1
---

## Goal

The refactor skill has run in `full` mode on `chrome-extension/constants.js`, as "How a task runs the refactor skill" in `sprint.md` states, and the pull request holds every Group A cleanup the pass made and kept.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The first `refactor:` commit on the branch names `chrome-extension/constants.js`.
- When the task changes the plugin library, `claude plugin validate --strict claude-code-plugin` and `claude plugin test claude-code-plugin` pass under the newest Claude Code, reported under `## Tested`: `chrome-extension/constants.js` is the settings contract the Sheets build writes into the plugin library.
