---
id: seal-capture
branch_prefix: refactor
depends_on: [seal-table-adapters]
agent: claude
plan_version: 1
---

## Goal

`lib/dr-capture/state.js` and `lib/dr-capture/redact.js` are sealed files, with the package objects "Names" in `sprint.md` lists. The content script calls them through those objects.

`lib/dr-capture/index.js` and its manifest entry are gone, and no text names `DR_CAPTURE` except historical records.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- A search for `DR_CAPTURE` as a whole word finds it only in historical records.
- Every redaction case passes with its input and expected text unchanged.
