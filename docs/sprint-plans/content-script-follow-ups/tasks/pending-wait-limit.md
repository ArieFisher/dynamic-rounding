---
id: pending-wait-limit
branch_prefix: fix
depends_on: [held-cell-rename]
plan_version: 1
---

## Goal

A pending table's settle wait has the same longest wait as the re-apply observer's, held once in the detection settings under a name that covers both uses. A pending table whose subtree keeps changing faster than the settle delay is re-tested at least once per longest wait. The comment beside the re-test cap states the new re-test rate. `docs/design.md` and the vocabulary rows for the settle delay, the settle wait, and the pending table state the longest wait for both. "The pending table's longest wait" in `sprint.md` holds the design reasoning.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- An extension test that changes a pending table's subtree every 50 milliseconds sees a re-test within the longest wait, and fails without the change.
- The existing re-apply observer tests of the longest wait pass with the renamed setting.
- The detection settings hold one longest wait, and no code holds a second.
