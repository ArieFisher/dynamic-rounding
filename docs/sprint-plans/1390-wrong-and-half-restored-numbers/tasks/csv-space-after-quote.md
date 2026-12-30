---
id: csv-space-after-quote
branch_prefix: fix
plan_version: 1
---

## Goal

In comma-separated text, spaces between a closing quote and the next comma, or the end of the row, leave the field a quoted field. A number in the quotes then rounds whole, on a page and in the plugin. The spaces stay where they are. Tab-separated text reads as on `main`. `sprint.md` holds the choice under "Decisions". The pull request closes [#1307](https://github.com/ArieFisher/dynamic-rounding/issues/1307).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- In the plugin suite, a `csv` block with the rows `A,"4,236,000" ,5` and `B,"5,236,111" ,6` keeps its first row and turns the second into `B,"5,000,000" ,6`. With a header row `Name,Units,N` above the first row, that row becomes `A,"4,000,000" ,5`.
- The extension suite holds the same first block, and a press and a second press return its text exactly.
- One case table covers the reader: one space, several spaces, a space after the last field of a row, spaces on both sides of the quotes, a doubled quote inside the field, a line break inside the field, an empty quoted field, and rows that end in a carriage return and a line feed.
- The same table holds three cases that read as on `main`: a word after the closing quote, a tab after it in CSV, and a space after it in TSV.
- A text whose rows hold 50,000 spaces after a closing quote is read within 100 ms.
- Section 20 of the manual test page holds a row with a space after a quoted number, and its expected values and tester's notes cover it. The section's other tables keep their results.
- The "field" row of `docs/vocabulary.md`, the comments on the reader, and the TSV line under the plugin README's known limits state the rule for both sides of the quotes.
