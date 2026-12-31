---
id: line-breaks-between-numbers
branch_prefix: fix
plan_version: 1
---

## Goal

A line break between two numbers separates them in every kind of cell. A cell or a field that holds whole numbers written as digits alone, one to a line, rounds each number, in Google Sheets, the extension, and the plugin. A cell whose digits read as an identifier on any one line stays as written, as on `main`.

`sprint.md` holds the choices under "Decisions" and the reasoning under "Line breaks". The pull request closes [#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table gives the result of the Sheets function for a text at the default offset, where "/" stands for a line break:

  | Text | Result |
  | --- | --- |
  | 12345 / 98765 | 10,000 / 100,000 |
  | 12345 / 98765 / 45678 | 10,000 / 100,000 / 45,000 |
  | 125 / 126 | 150 / 150 |
  | 12345, an empty line, 98765 | 10,000, an empty line, 100,000 |
  | 1 234 567 / 7 654 321 | 1,000,000 / 7,500,000 |
  | 125 126 / 127 128 | 150,000 / 150,000 |
  | $12345 / 98765 | $10,000 / 100,000 |
  | 007 / 12345 | 007 / 10,000 |

- The same table holds texts that stay as written: "4165 5512 / 4165 5513", "44 20 7946 0958 / 44 20 7946 0959", "12345 / 4165 5512", "978 0 306 / 40615 7", "416 / 555 / 1234", "2024 / 2025", and "12345 98765" on one line.
- A line break written as a carriage return and a line feed gives the same results, and the result keeps both characters.
- In the plugin suite, a `csv` block with the rows `Item,Units` and `A,"12345<line break>98765"` becomes `A,"10,000<line break>100,000"`. The same rows in a `tsv` block round both numbers, and the fields after them keep their column as the rules for a TSV field state.
- The extension suite holds the same CSV block, and a native table cell and a grid cell that each hold both lines in one text node. Both numbers round in each, and a second press returns the text exactly.
- Every existing identifier shape case and every existing `<br>` case passes unchanged.
- Section 20 of the manual test page holds a row with a quoted field of two whole numbers on two lines, and its expected values and tester's notes cover it. The section's other values keep their results.
- The line on whole numbers in a quoted field comes out of the plugin README's known limits. The extension's README, `js/README.md`, and the comment on the shape state the rule for lines. The changelog's Unreleased section holds an entry with a before and an after.
