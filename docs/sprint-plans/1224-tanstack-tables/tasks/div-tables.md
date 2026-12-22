---
id: div-tables
branch_prefix: fix
depends_on: [undrawn-cells]
plan_version: 1
---

## Goal

A right-click on a table built from `<div>` elements registers it when its rows have a grid or flex layout and the element around them does not. The geometry probe's other conditions still hold, and the load-time scan still registers no unmarked grid.

`sprint.md` holds the reasoning under "The geometry probe reads the rows' layout". The "geometry probe" row of `docs/vocabulary.md` states the layout condition.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- On a prototype, one assertion of the extension suite failed: one that matches the text of the code that reads the list of layouts. The pull request changes that assertion alone.
- A case table covers a block container with flex rows, a block container with grid rows, a block container with block rows, a block container where one sampled row has a block layout, and a flex container with block rows. The first two and the last one pass the layout condition; the other two do not.
- A right-click inside a block container of flex rows that hold no value the extension can round registers nothing.
- The probe reads the layout of no more rows than the sample size in the detection settings.
- In headless Chromium, the new test page section holds one `<div>` table with rows in normal flow and one with rows placed by absolute position, each with its header in a separate element. Neither gets a table pillbox at page load, and each gets one after a right-click on a body cell.
- `node scripts/check-test-page.js 12 51` passes on every table: an unmarked grid and the label-and-value columns.
