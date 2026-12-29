---
id: seal-table-step
branch_prefix: refactor
depends_on: [seal-text-files]
agent: claude
plan_version: 1
---

## Goal

`core/ladder.js`, `core/table.js`, `core/delimited.js`, and the Sheets entry source are sealed files, with the package objects "Names" in `sprint.md` lists.

The Sheets entry source also declares `ROUND_DYNAMIC` at the top level, with its comment block unchanged, so Google Sheets still shows the help card and the bump workflow still finds the version line.

The plugin library exports the package objects its readers use and the settings contract, through `js/src/plugin-exports.js`, and the plugin's own files read functions through those objects. When that file does not exist on `main`, write a plan change: "Before this plan merges" in `sprint.md` was not met.

`js/CHANGELOG.md` holds an Unreleased entry: the pasted library now exposes `ROUND_DYNAMIC` and names that start with `DR_`, so a script that called one of its helper functions no longer can.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The Sheets library declares exactly 12 top-level names: the ten core package objects, `DR_SHEETS_ENTRY`, and `ROUND_DYNAMIC`. A Sheets test asserts the list.
- The Sheets suite still runs each result kind on its own copy of the built file.
- The test that a frozen max magnitude computes no max magnitude replaces the function on its package object, and fails when the table step computes one.
- The pull request lists a manual test: paste the Sheets library into Apps Script, and check the help card and one formula in each mode.
