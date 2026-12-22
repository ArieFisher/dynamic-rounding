---
id: column-change
branch_prefix: fix
depends_on: [sort-mark]
plan_version: 1
---

## Goal

A table keeps its table settings when its shape changes, except the range expression, which becomes blank. A table that is on therefore stays on, and simplifies the columns it now holds, when the page scrolls sideways through columns, pins a column, groups by a column, or hides one. A table that is off stays off and keeps its lens.

The restore of the originals still runs before the fresh registration, so the fresh originals hold the page's text and never the extension's. `sprint.md` holds the reasoning under "Column changes: the settings carry over", and the results the product manager accepted under "Decisions".

The rule "A table whose shape changes is a new table" in `docs/design.md` is replaced, and every reference this change makes false is corrected, the "register", "table settings", and "shape fingerprint" rows of `docs/vocabulary.md` and the extension's README among them.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- On a prototype, 19 assertions of the extension suite failed under this rule. The pull request changes only assertions that state the old rule, and gives the old rule each one stated.
- After a column change on a table that is on, the table is on; its lens, switches, and granularities are unchanged; and its range expression is blank.
- After a column change on a table that is off, the table is off, its lens is unchanged, and its cells show the page's text.
- After a column change and then a press that turns the table off, every cell shows the page's text exactly, a cell that survived the change included.
- A column change on a table that is not active leaves the active table and the sidebar's values as they were.
- A native table and a grid give the same results, and a delimited block whose count of fields changes keeps its settings under the same rule.
- In headless Chromium, the new test page section holds a table that draws only the columns in view. After a press on the table pillbox, a sideways scroll and a scroll back each leave the table on with simplified values in every drawn column.
- On a native table of 9,900 cells in headless Chromium, the median time of five shape changes is at most 2.5 times the median on the task's base commit, on the same runner. The pull request states both.
