---
id: delimited-format
branch_prefix: feature
plan_version: 1
---

## Goal

The table step returns patches that keep delimited text whole. A CSV row keeps its count of fields after simplification, and each TSV column keeps its start position, except where a rounded number has no room even without group marks. A cell with no delimiter gets the same patches as today, so no platform shows a change until the tasks after this one.

`sprint.md` holds the rules under "Decisions" and the interface under "delimited-format". `chrome-extension/core/delimited.js` and its reader are on `main` before the sprint starts, as "Before this sprint" states. When they are not, write `plan-change.md`.

## Acceptance tests

- One case table runs text through the reader, the classification ladder, and the table step under the shipped defaults, applies the patches, and compares the text. Its CSV rows hold a header row and a first column of labels, and give: `1234` to `1000`, `1234567` to `1000000`, `$4321.55` to `$4500`, `(1234)` to `(1000)`, `41.3%` to `40%`, `2024-03-15` to `2024`, and the quoted `"1,234,567 units"` to `"1,000,000 units"`. Reading the result again gives the same count of fields in every row.
- Its TSV rows, at a tab width of 8, with a one-character first column and a column after the value, give: `1234` to `1,000`, `1234567` to `1000000`, `1,234,567` to `1,000,000`, `9999999` to `10000000`, `12345.67` to `10,000` and two spaces, and `2024-03-15` to `2024` and six spaces. A value in the last column takes no spaces.
- A test computes each TSV column's start position before and after, at tab widths of 4 and 8. Every position is the same, except after a number that has no room even without group marks.
- A cell with no `delimited` field gets the same patches as before the change, and `node js/tests.js` passes with no edit to an expected result.
- `docs/capability-map.md` states how the table step fits patches to delimited text.
- The tests under "Acceptance tests for every task" in `sprint.md` pass.
