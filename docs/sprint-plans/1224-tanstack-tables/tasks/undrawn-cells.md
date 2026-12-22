---
id: undrawn-cells
branch_prefix: fix
depends_on: [settle-wait-limit]
plan_version: 1
---

## Goal

The extension reads the text of a cell before the browser draws the cell, when `content-visibility: auto` delays the drawing. A table whose rows are all undrawn at the load-time scan registers at that scan. On a table that is on, the rows below the visible part of the page hold simplified values before and after the user scrolls to them.

A cell the page hides keeps its current reading: `visibility: hidden`, `display: none`, `content-visibility: hidden`, and a shadow tree's fallback text in a drawn cell. `sprint.md` holds the reasoning under "Cells the browser has not drawn".

The "rendered text" row of `docs/vocabulary.md` states what the rendered text of an undrawn cell holds.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- A case table covers the rendered text of a drawn cell, an undrawn cell, a cell in a `display: none` row, a cell under `visibility: hidden`, a cell under `content-visibility: hidden`, and a cell in a browser with no `checkVisibility` call. Only the undrawn cell's result changes.
- In headless Chromium, the new test page section holds a table of at least 100 rows whose rows carry `content-visibility: auto` and arrive from a script. The table registers on 10 of 10 page loads.
- On that section, after a press on the table pillbox and with no scroll, every row holds simplified values. After a second press, every cell holds the page's text exactly.
- On a native table of 9,900 cells in headless Chromium, the median time of five first simplifications is at most 1.2 times the median on the task's base commit, on the same runner. The pull request states both.
