---
id: returning-column
branch_prefix: fix
plan_version: 1
---

## Goal

When a page takes cells out of a table that is on and later puts the same cells back, turning the table off gives those cells their original text. After a shape change, the fresh registry entry holds the records of cells outside the table. It holds no record that the old entry had for a cell still in the table. `sprint.md` holds the reasoning and the remaining limit under "A column that comes back". The pull request closes [#1230](https://github.com/ArieFisher/dynamic-rounding/issues/1230).

Native tables and grids give the same result. A delimited block holds one record on the block itself, so the rule reaches no cell there.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- On a native table and on a grid that are on, one sequence test takes a column out, lets the re-apply observer's pass run, puts the same cells back, lets the next pass run, and turns the table off. Every cell shows the page's text exactly.
- While the table is on, the cells that come back show the values their originals round to, and a lens change after that rounds from the originals.
- When the page rewrites a cell while the cell is out, that cell keeps the page's new text after the table turns off.
- When the user turns the table off while the column is out and the column then comes back, the next press leaves every original recorded: the press after it shows the page's text exactly.
- The two existing "fingerprint originals" assertions on a discarded entry pass unchanged.
- A new section at the end of the manual test page holds a table with a button that takes a column out and puts the same cells back, with invented values and tester's notes. In headless Chromium, the sequence of the first test gives the same result there.
- On a native table of 9,900 cells in headless Chromium, the median time of five shape changes is at most 1.2 times the median on the task's base commit, on the same runner. The pull request states both.
- The rule "A table whose shape changes keeps its settings" in `docs/design.md` and the comment above the discard state which records carry over, and why.
