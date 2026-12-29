---
id: seal-table-adapters
branch_prefix: refactor
depends_on: [seal-table-step]
agent: claude
plan_version: 1
---

## Goal

`lib/dr-table/cells.js`, `lib/dr-table/adapters.js`, `lib/dr-table/classify.js`, `lib/dr-table/detect.js`, and `lib/dr-simplify/placement.js` are sealed files, with the package objects "Names" in `sprint.md` lists.

`lib/dr-table/index.js`, its manifest entry, and the tests that compare it with its sources are gone, and no text names `DR_TABLE` except historical records.

The adapters and the detection code call each other. Both calls happen after every file has loaded, so the seal needs no change of order.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- A search for `DR_TABLE` as a whole word finds it only in historical records.
- The suite covers a native table, a grid, and a delimited block with the sealed files.
