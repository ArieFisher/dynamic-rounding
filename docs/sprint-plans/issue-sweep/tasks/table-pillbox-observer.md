---
id: table-pillbox-observer
branch_prefix: refactor
depends_on: [test-helper-fold]
plan_version: 1
---

## Goal

The table pillbox view holds one resize observer for every registered table, so one burst of layout shifts that resizes several tables runs one reposition of every table pillbox, not one per resized table ([#1035](https://github.com/ArieFisher/dynamic-rounding/issues/1035)). The view creates the observer when the first table pillbox is drawn, observes each table when its table pillbox is drawn, and stops observing a table when its table pillbox is removed. A table pillbox sits where it sits on `main` after every resize. `sprint.md` holds the design under "One resize observer".

The pull request closes #1035.

## Acceptance tests

- A case in the table pillbox tests: with three registered tables, one resize callback that reports all three tables runs the reposition of every table pillbox once.
- A case in the table pillbox tests: removing one table's table pillbox stops observing that table and leaves the other tables observed; removing the last one leaves no table observed.
- The existing tests of a table pillbox's position after a table resizes pass unchanged in what they assert.
- `node scripts/check-test-page.js 44 46` passes; when the session cannot run a headless browser, the pull request's `## Manual tests` names the section.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
