---
id: tall-merged-cell
branch_prefix: fix
plan_version: 1
---

## Goal

A cell merged down more than 1,000 rows holds its grid column for every row it covers, up to the HTML limit of 65,534. The limit for a cell merged across stays 1,000. Every column rule then acts on the column the user sees. The pull request closes [#1246](https://github.com/ArieFisher/dynamic-rounding/issues/1246).

Native tables and grids read spans through the same code, so both get the same limits.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table, on a native table and on a grid, reads a first cell merged down 1,200 rows in a table of 1,201 rows. The first cell read in rows 2, 1,000, 1,001, and 1,200 sits in grid column 1, and the first cell in row 1,201 in grid column 0, counted from 0.
- The limits hold at their edges: a row span of 70,000 reads as 65,534, a column span of 2,000 reads as 1,000, and a row span of 0 still runs to the end of the table.
- In headless Chromium, on a table of 1,200 rows whose first cell covers all of them, a press rounds the second column in rows 1,000 to 1,200. The pull request states the values of one such row before and after.
- The comment on the span reader states each limit and its source.
