---
id: line-breaks-between-numbers
branch_prefix: fix
plan_version: 1
---

## Goal

A line break between two numbers separates them in every kind of cell. A cell or a field that holds whole numbers written as digits alone, one to a line, rounds each number, in Google Sheets, the extension, and the plugin. The result is the one a `<br>` tag between the same numbers gives in a markdown table on `main`. The one exception is three lines that together form a phone number, which stay as written.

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
  | 4165 5512 / 4165 5513 | 4,000 5,500 / 4,000 5,500 |
  | 12345 / 4165 5512 | 10,000 / 4,000 5,500 |
  | 44 20 7946 0958 / 44 20 7946 0959 | 45 20 8,000 0958 / 45 20 8,000 0959 |

- The same table holds texts that stay as written: "416 / 555 / 1234", "2024 / 2025", and "12345 98765", "4165 5512", and "44 20 7946 0958", each on one line.
- A line break written as a carriage return and a line feed gives the same results, and the result keeps both characters.
- In the plugin suite, a `csv` block with the rows `Item,Units` and `A,"12345<line break>98765"` becomes `A,"10,000<line break>100,000"`. The same rows in a `tsv` block round both numbers, and the fields after them keep their column as the rules for a TSV field state.
- The extension suite holds the same CSV block, and a native table cell and a grid cell that each hold both lines in one text node. Both numbers round in each, and a second press returns the text exactly.
- The plugin's cells no longer state whether their digits sit in more than one text piece. The assertions that read that fact come out, and every other `<br>` case passes unchanged. The comment that lists a cell's fields states the change.
- Every existing identifier shape case passes unchanged, and so does every case in the extension suite with digits in more than one text piece.
- Section 20 of the manual test page holds a row with a quoted field of two whole numbers on two lines, and its expected values and tester's notes cover it. The section's other values keep their results.
- The line on whole numbers in a quoted field comes out of the plugin README's known limits. The extension's README, `js/README.md`, and the comment on the shape state the rule for lines. The changelog's Unreleased section holds an entry with a before and an after.
