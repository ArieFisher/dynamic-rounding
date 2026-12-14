---
id: active-table-notices
branch_prefix: refactor
plan_version: 1
---

## Goal

The application model publishes every state-change topic about the active table: an activation, a table switch, and a discarded active table. The content script's controller code publishes none of them, and still publishes the activate intent. The sidebar behaves as on `main`: it flashes on every right-click activation, the already active table included; it writes its "table switch" debug row on a table switch; and it sends a redraw read after each of the three. The rule "Every action takes one path" in `docs/design.md` holds for the active table with no exception. "The active-table notices" in `sprint.md` holds the design reasoning.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- A source test in the extension suite fails when the content script's controller code publishes a state-change topic about the active table.
- Extension tests show, for a right-click on a table, a right-click on the already active table, a press on a table that is not active, a shape change of the active table, and the removal of the active table from the page, the same sidebar redraws, flashes, and debug rows as on `main`.
- Every topic list entry, test, and comment that named the content script as the publisher of these topics names the model.
