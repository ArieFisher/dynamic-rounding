---
id: menu-data-tables-only
branch_prefix: fix
depends_on: [test-helper-fold]
plan_version: 1
---

## Goal

A right-click and the menu toggle act only on a data table ([#637](https://github.com/ArieFisher/dynamic-rounding/issues/637), path A). When the geometry probe returns an element that fails the data test, the right-click activates nothing, the sidebar receives no table-activated topic, and the menu toggle finds no table: nothing enters the registry, and no cell changes. `sprint.md` holds the decision and the design under "Only data tables take a right-click".

The application model's setters keep creating an entry for an element they receive, so the test suite's direct setter calls keep working; the change sits at the right-click, where the element enters the action path. Every comment and living-document sentence that describes a settings write registering a table, or the lens choice running at a first settings write for an unregistered table, is corrected or removed, and so is any code path left with no caller.

The pull request closes #637.

## Acceptance tests

- A case in the detection tests: an unmarked grid of six rows of one numeric cell each, which passes the geometry probe and fails the data test, gives no target to a right-click.
- The controller test that today asserts the defect (an unregistered grid turns on through the menu toggle) asserts the new behavior instead: after a right-click and a menu toggle on that grid, the active table is unchanged, the registry holds no entry for the grid, and its cell text is unchanged.
- An unmarked grid that passes the data test still registers, activates, and toggles on a right-click, as on `main`.
- Section 17 of the manual test page holds an unmarked grid of one numeric cell per row, laid out as a grid, which the geometry probe qualifies and the data test fails, with tester's notes that state a right-click and the menu toggle leave it unchanged and the sidebar unbound. The pull request's `## Manual tests` names sections 12 and 17, which the test page check cannot run because their tables show no table pillbox at load.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
