---
id: settle-wait-limit
branch_prefix: fix
depends_on: [column-change]
plan_version: 1
---

## Goal

A settle wait ends at the longest wait, even while the page never stops changing. A pending table that the page updates without a pause is re-tested once per longest wait and registers when it passes the data test. A table that is on gets one re-apply pass per longest wait under the same updates.

A burst that does pause behaves as before: the wait ends one settle delay after the last change. `sprint.md` holds the cause under "The settle wait ends at the longest wait".

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- A test with a controlled clock and timer queue sends changes past the longest wait, each one arriving before the timer that is due can run. The action runs once, and a change after it starts a new burst.
- The same test covers both users of the settle wait: a pending table's re-test and the re-apply observer's pass.
- A burst that ends before the longest wait runs its action once, one settle delay after its last change.
- In headless Chromium, the new test page section holds a table that starts empty, fills in, and then changes a cell again and again with no pause between changes. The table gets a table pillbox within 5 seconds of page load. The pull request states whether the section also reproduces the defect on the task's base commit; when it does not, the controlled test above is the evidence for the fix.
