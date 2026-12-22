---
id: stacked-table
branch_prefix: feature
plan_version: 1
---

## Goal

A stacked table, one outer table whose every row holds one cell with only a table in it, registers once, and its inner tables do not register. One press on its table pillbox simplifies every row below the top one, and a second press restores every value. The rule covers native tables and grids, at page load, on a right-click, and when the page adds the tables later.

`sprint.md` holds the rule's three conditions, the design, and the decisions. The adapters join the inner tables' rows, so every layer above them follows. A stacked table and its inner tables never both hold a table pillbox.

## Acceptance tests

- A test built from a synthetic copy of the franchises table (a header table, then four franchise tables, each with hidden film rows below its first row) registers one table. After simplification under the shipped defaults, every franchise row changes, the header row stays as written, and a restore returns every original. The test fails on `main`.
- `docs/table-kind-pairs.md` holds a row for the stacked table with the state `same`, and its comparison test draws the same stacked table as native tables and as grids. A native outer table that holds grids registers once as well.
- One case table holds the layouts that stay separate: an inner table below the top one that opens with a header row, inner tables of different widths, text beside an inner table, a row with no table in it, one row alone, two cells in an outer row, and inner tables of one cell. In each, the same tables register as on `main`.
- Two inner tables without headers, of the same width, register as one table.
- A right-click on a cell of an inner table makes the outer table active.
- When a second inner table arrives after the first one registered alone, the outer table registers, and the first inner table's registry entry and table pillbox go, with its originals restored. When an outer row with no table arrives, the next action on the outer table discards it, and each inner table that passes the data test registers.
- A merged cell that spans past the end of one inner table moves no grid column in the next.
- A test counts row reads during the load-time scan: a stack of 400 inner tables takes no more than 5 times the reads of a stack of 100.
- A new section of `docs/test-pages/test-tables-1.html` holds the franchises table as native tables and as grids, with tester's notes and an expected-value comment, and `node scripts/check-test-page.js <that section>` passes on both.
- `docs/vocabulary.md` holds rows for "stacked table" and "inner table", and `docs/design.md` holds the rule and its reason.
- The tests under "Acceptance tests for every task" in `sprint.md` pass.

The pull request lists one manual test: on the Wikipedia page with the film franchises table, one table pillbox shows, and a press simplifies every franchise row, with a franchise collapsed and expanded.
