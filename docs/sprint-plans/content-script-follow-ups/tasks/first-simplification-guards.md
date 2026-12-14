---
id: first-simplification-guards
branch_prefix: refactor
depends_on: [active-table-notices]
plan_version: 1
---

## Goal

The first simplification checks the range expression and the row count through the one simplification pass alone, with no guards of its own in front of the pass, and it still returns the range status its caller publishes. "Decisions" in `sprint.md` holds why this is a cleanup and not a defect fix: no product path reaches a registered table with no rows.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- An invalid range expression still publishes the range error and writes nothing; the existing range expression tests pass unchanged.
- The first simplification holds no check of the range expression or of the row count other than the pass's own.
