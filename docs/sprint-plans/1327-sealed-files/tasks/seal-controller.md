---
id: seal-controller
branch_prefix: refactor
depends_on: [seal-pillbox-view]
agent: claude
plan_version: 1
---

## Goal

`content.js` is a sealed file, with the package object `DR_CONTROLLER`. No other source reads it, so every name on the object is one the tests read.

Some tests load a second copy of all the content scripts beside the first. They work with the sealed controller.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- Each content script declares one top-level name, apart from the constants file.
- The pull request lists a manual test in Chrome on `docs/test-pages/test-tables-1.html`: turn a table on and off, change the lens in the sidebar, and use the menu toggle.
