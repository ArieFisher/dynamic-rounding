---
id: seal-pillbox-view
branch_prefix: refactor
depends_on: [seal-capture]
agent: claude
plan_version: 1
---

## Goal

`table-pillbox-view.js` is a sealed file, with the package object `DR_TABLE_PILLBOX_VIEW`. The controller calls it through that object.

The tests reset some of the view's variables, such as the one that records an injected style. The package object gives each of those a getter and a setter.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The scan that shows the view assigning none of the controller's variables still fails on a planted assignment.
- The pull request lists a manual test on `docs/test-pages/test-tables-1.html`: press, collapse, and scroll with a table pillbox.
