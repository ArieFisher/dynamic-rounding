---
id: label-value-column
branch_prefix: feature
depends_on: [stacked-table, delimited-format]
plan_version: 1
---

## Goal

A right-click on a column of rows that each hold a label at the left edge and a value at the right edge registers the column, whatever the widths of its labels, when it has four or more rows. The minimum of four holds for every unmarked grid.

`sprint.md` holds the design and the decisions: the geometry probe compares row edges when first-cell widths differ, and the minimum count of children in the detection settings drops from five to four.

The test page check also reads a section whose table registers only on a right-click, so this shape and later ones have an automated check on the manual test page.

## Acceptance tests

- The geometry probe's tests hold cases that pass: labels of different widths in rows that share both edges, and a grid of four rows. They hold cases that fail: three rows, rows whose right edges differ (a badge beside its label), rows whose last cell does not sit to the right of the first, and a menu whose rows hold no number. The passing cases fail on `main`.
- A style probe that reads no boxes gives no match on row edges and throws nothing.
- A panel of three label-and-value columns, one of them four rows long, registers each column alone on a right-click. A panel of four such columns registers as one table.
- The two tests that hold the minimum at five hold it at four.
- `scripts/check-test-page.js` checks a section that states its table registers on a right-click: no table pillbox before the right-click, one after it, and then the press and the expected values as for any section. It passes on section 12, which gains an expected-value comment. The script's header comment and `CONTRIBUTING.md` describe the right-click.
- A new section of `docs/test-pages/test-tables-1.html` holds a panel of three label-and-value columns, with tester's notes and an expected-value comment, and `node scripts/check-test-page.js <that section>` passes on each column.
- The grid of section 18 holds three rows, its header row included, and its tester's notes state that a right-click shows no table pillbox. An extension test holds that shape.
- The text that states five children, or first-cell widths alone, is corrected: the "geometry probe" row of `docs/vocabulary.md`, the detection section of `chrome-extension/README.md`, the comment in section 12, and the comments in the tests. `docs/vocabulary.md` holds a row for "label-and-value column".
- The tests under "Acceptance tests for every task" in `sprint.md` pass.

The pull request lists one manual test: on a Google Finance quote page, a right-click on each column of key figures shows a table pillbox, and a press simplifies the column.
