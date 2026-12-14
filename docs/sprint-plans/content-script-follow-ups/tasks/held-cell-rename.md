---
id: held-cell-rename
branch_prefix: refactor
depends_on: [first-simplification-guards]
plan_version: 1
---

## Goal

The vocabulary term "held cell" reads "intact cell", with "held cell" in its Not column and a block pattern for it, and the sort result `'held'` reads `'intact'`. No code, comment, test name, test group heading, or living document uses "held" for a simplified cell that still shows its original or its written text. "Held" keeps its one other meaning, a value left as written, as on the manual test page.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- `scripts/check-vocab.sh` blocks a new line that writes "held cell".
- A search of the repository outside historical records finds no "held cell" and no `'held'` sort result.
