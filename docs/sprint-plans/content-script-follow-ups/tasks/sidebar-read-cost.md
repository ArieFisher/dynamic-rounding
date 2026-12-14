---
id: sidebar-read-cost
branch_prefix: docs
depends_on: [pending-wait-limit]
plan_version: 1
---

## Goal

The rule "Every walk, wait, and count has a cap" in `docs/design.md` states that the redraw read and the lens choice each read every cell of a table with no cell cap, when each runs, and why the cost is accepted, citing the pass duration the detection settings record. The vocabulary's cell cap row agrees with it. "The redraw read's cost" in `sprint.md` holds the facts.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The branch changes only documentation files.
- Each fact the new text states matches the code on `main` when the task runs.
