---
id: restore-and-stack-end
branch_prefix: fix
plan_version: 1
---

## Goal

A table never shows a mix of rounded and original numbers that the user did not ask for. `sprint.md` holds the choices under "Decisions" and the reasoning under "Restore" and "A stacked table that ends".

- A restore puts back every cell whose original the registry entry holds, whatever class the page left on the cell.
- When a stacked table ends, each inner table that registers takes its table settings, with a blank range expression. Each one below the top inner table also has the First row switch on.
- A press or a sidebar apply that ends a stacked table gives every part the same on/off value.

Native tables and grids give the same result. A delimited block holds its one record on the block itself, so neither rule changes it. The pull request closes [#1315](https://github.com/ArieFisher/dynamic-rounding/issues/1315) and [#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- On a native table and on a grid that are on, the page resets the class of a column's cells and the user turns the table off. Every cell shows the page's text exactly. The result is the same when the page also takes the column out, lets the re-apply observer's pass run, and puts the same cells back.
- When the page resets a cell's class and also rewrites its text, the cell keeps the page's new text after the table turns off.
- A cell that carries the marker class and has no record keeps its text and its class through a restore, as on `main`.
- On each kind of stacked table the suite draws, with the table on, the page adds a row that ends the stack, and the pass runs. Every inner table that registers is on, and every number the user saw simplified is still simplified, the first row of each inner table below the top one included. Run this with a row the outer table registers with, such as "Total" and 12,345, and with a row of one text cell.
- With the stacked table off, the same change leaves every part off.
- When a press ends the stack, every part shows its originals after a press that turns the table off, and is on after a press that turns it on. The existing "every original is back" assertions pass unchanged. A sidebar apply that ends the stack gives every part the apply's on/off value.
- No inner table becomes the active table, and an open sidebar still shows the active table's settings.
- A test stand-in that answers a query for the marker class alone can change to answer the restore's query. No expected value of an existing assertion changes.
- On a native table of 9,900 cells in headless Chromium, the median time of nine presses that turn the table off is at most 1.2 times the median on the task's base commit, on the same runner. The pull request states both.
- Section 57 of the manual test page also covers a class the page resets, and section 50 a row that ends the stack, each through a button, with tester's notes. The sections' existing results stay.
- In `docs/design.md`, the rules "A table whose shape changes keeps its settings" and "A stacked table is one table" state the new behavior. So do the "table settings" row of `docs/vocabulary.md` and the comments on the restore and the shape check.
