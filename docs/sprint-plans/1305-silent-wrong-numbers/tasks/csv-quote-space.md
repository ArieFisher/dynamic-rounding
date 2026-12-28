---
id: csv-quote-space
branch_prefix: fix
plan_version: 1
---

## Goal

In comma-separated text, spaces between a comma, or the start of a row, and an opening quote leave the field a quoted field. A number in the quotes then rounds whole, on a page and in the plugin. The spaces stay where they are. Tab-separated text reads as on `main`. `sprint.md` holds the choice under "Decisions". The pull request closes [#1194](https://github.com/ArieFisher/dynamic-rounding/issues/1194).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- In the plugin suite, a `csv` block with the rows `A, "4,236,000"` and `B, "5,236,111"` becomes `A, "4,000,000"` and `B, "5,000,000"`. With a header row `Name, Units` above the second row, that number also becomes "5,000,000".
- The extension suite holds the same first block, and a press and a second press return its text exactly.
- One case table covers the reader: one space, several spaces, a space before the first field of a row, a doubled quote inside the field, a line break inside the field, a space and a quote with no closing quote, and a space before an unquoted field. The last two read as on `main`.
- A `tsv` block with a space before an opening quote gives the same result as on `main`.
- Section 20 of the manual test page holds a row with a space before a quoted number, and its expected values and tester's notes cover it. The section's other tables keep their results.
- The plugin README's known limits no longer list the space before a quote for CSV, and state the limit for TSV. The "field" row of `docs/vocabulary.md` states the rule.
