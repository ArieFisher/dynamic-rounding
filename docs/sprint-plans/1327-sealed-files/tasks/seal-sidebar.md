---
id: seal-sidebar
branch_prefix: refactor
depends_on: [seal-controller]
agent: claude
plan_version: 1
---

## Goal

`sidebar.js` is a sealed file, with the package object `DR_SIDEBAR`, which holds the names the tests read. `background.js` is sealed and declares no top-level name, because nothing reads one.

The check's list of files not sealed yet is gone, and the check allows only the two special files "Names" in `sprint.md` describes.

`docs/design.md` describes the finished state: the content scripts share one scope that holds package objects and the two contracts alone.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The check fails on any new file that is not sealed, with no list to add the file to.
- The pull request lists a manual test in Chrome: open the sidebar from the toolbar icon, move each lens control, and submit a capture from the menu.
