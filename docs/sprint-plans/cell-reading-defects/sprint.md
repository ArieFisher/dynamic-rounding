---
plan_version: 1
---

# Sprint: cell-reading defects

## Intent

Two open defects change what a reader sees in a table, each from a different rule:

- [#798](https://github.com/ArieFisher/dynamic-rounding/issues/798): a pure cell that ends in its currency or percent sign and a period loses the sign. "45%." shows as "45" and "1,234 kr." as "1,000", on the extension, Sheets, and the plugin.
- [#620](https://github.com/ArieFisher/dynamic-rounding/issues/620): two years stacked on separate lines in one cell round to "2,000" above "2,000" on both table kinds of the extension, while a lone year in a cell stays as written.

Each fix is checked on the manual test page in a headless browser, through the test page check, on the section that holds its shape: section 2 for #798 and section 25 for #620. Neither section holds expected values the check can read today, so a first task writes them.

Once this sprint merges, the sign and its period stay, stacked years read as years on every platform that shares the date reader, and the test page check passes on sections 2 and 25.

## Out of this sprint

- [#796](https://github.com/ArieFisher/dynamic-rounding/issues/796), a date-time followed by a footnote marker. It no longer reproduces on `main`: the ladder now reads dates and times with each superscript blanked. See Simplicity, item 6.
- A year inside words ("FY 2024") and a year range on one line ("2024-2025"). Both round today as numbers inside text. Nothing reported either, and each needs its own product rule.
- Stacked numbers that are not years ("125" above "126"). The extension rounds each one, and Sheets holds the cell as an identifier. That difference is outside these two defects.
- Python's reading of text. Python passes every text input through unchanged, so #798 does not reach it.

## Decisions

Recommended to the product manager on 2026-12-10. Merging this plan approves them.

- **#798: a final period stays outside the number span, for every pure cell.** "1,234 kr." becomes "1,000 kr.", "$1,234." becomes "$1,000.", "1,234." becomes "1,000.", and "45%." stays "45%.". Rejected: keep the period only after a sign, which leaves "1,234." losing its period, a second rule for one question.
- **#620: a cell whose every non-blank line is a bare year reads each line as a bare year.** "2024" above "2025" stays as written on both table kinds, as "2024" alone does. Rejected: read any line that holds only a year as a year, which would also hold "2020" under a label line ("Units" above "2020"), where 2020 can be a count.

## Design

### Expected values the test page check can read

The test page check reads a section's expected values from an HTML comment, one `<input> -> <output>` line per cell: the input is the cell's text as the check reads it (the cell's shown text with each whitespace run turned into one space), and the output is the text the cell shows after a press on the table pillbox under the shipped defaults. Section 2 holds no such comment, and section 25's comment holds notes for a person ("125 above 126 -> each rounds, both tables"), which the check reads as cell text no cell holds. The `test-page-expectations` task writes both comments in the form the check reads, from what the cells show on `main`, so the check passes on both sections before either fix. Each fix then adds the lines for its own new cells. Rejected: each fix task writing its section's whole comment, which makes a failed check unable to tell an old expected value from the new behavior.

### #798: one place decides where a pure cell's number ends

The number reader reads "45%." as the number "45." with a decimal mark and no fraction, so the ladder treats the cell as a pure cell. The number span stops its trailing run at the period, because a period is not a format mark, so the span covers the whole text and the write-back replaces the sign with the digits. The fix widens the pure cell's trailing run to end in one optional period. The identifier reader and the range pattern read the same trailing run, so the task checks each of them against the widened run in the same change. On `main`, "416-555-1234." already stays as written and each end of "12–18%." already rounds with its sign kept; the task's tests hold both results unchanged. Rejected: a special case in the write-back for a sign before a period, a second path for one rule.

### #620: widen the bare-year rule, not the placement step

The date reader reads a bare year only when the year is the whole text. The issue proposed a change in the placement step, but the placement step no longer holds a stacked-cell test on `main`, so the rule belongs in the date reader: a text whose every non-blank line is a bare year holds one date per line. The date reader is shared, so Sheets and the plugin take the same rule at the same merge. A Sheets cell holding "2024" above "2025" stays as written today through the identifier shape for grouped digits, and stays as written after the change, now as two years.

### Three tasks

- `test-page-expectations` changes the manual test page alone. It runs first.
- `trailing-period` and `stacked-years` each depend on it, because each adds its cells' lines to a comment it writes and runs the check on that section. Both change the shared library, rebuild both generated libraries, and write to the changelog's Unreleased section and the manual test page, so they share the area `shared-library` and run one after the other. Neither needs the other's code, so neither depends on the other.

## Simplicity

Line counts are estimates from reading the code on `main` at 856788a, not measured.

1. **Size.** The code grows by about 5 code lines and 4 comment lines in all:
   - `test-page-expectations`: no code; two HTML comments of about 20 lines in all.
   - `trailing-period`: about 1 code line in the pure cell's trailing run and 2 comment lines; the tests add about 20 lines and the test page two cells.
   - `stacked-years`: about 4 code lines and 2 comment lines in the bare-year read in the date reader; the tests add about 20 lines and the test page one row on each table.
   Each change maps to one defect the Intent lists, or to the check that tests it.
2. **Duplicates.** The number reader and the number span each decide where a pure cell's number ends; the `trailing-period` task makes the span's trailing run agree with the reader on a final period, in the shared pattern the identifier reader also reads, not in a copy. Section 25's tester's notes and its comment state the same expected results, one for a person and one for the check; the tester's notes stay, because the check reads only the comment. No `refactor/` pull request goes first: each code change sits inside one function.
3. **Removals.** None found: each task holds one defect or the check that tests it.
4. **Orphans.** None expected.
5. **Bounds.** No walk, wait, retry, count, or queue is added. The bare-year read splits a cell's text into lines once, linear in the cell's length. The widened trailing run adds one optional character, with no nested quantifier.
6. **Current behavior.** Run on `main` at 856788a:
   - Through the plugin library with the shipped defaults, "45%." returns "45", "1,234 kr." and "1,234 €." return "1,000", "$1,234." returns "$1,000", and "45%" returns "45%". Through the Sheets library, `ROUND_DYNAMIC("45%.")` returns "45" and `ROUND_DYNAMIC("1,234 kr.")` returns "1,000".
   - Through the extension in headless Chromium, on a page holding a native table and a grid whose cell holds "2024" and "2025" in two `<div>` elements, both cells show "2,000 2,000" after a press on the table pillbox; a cell holding "2024" alone stays as written. Through the Sheets library, `ROUND_DYNAMIC("2024\n2025")` returns the text unchanged.
   - `node scripts/check-test-page.js 2 25` stops on section 2 with "found 1 tables and 0 expected values", and fails every line of section 25 on both tables with "no cell holds", e.g. "no cell holds \"125 above 126\"".
   - #796 does not reproduce: through the plugin library, "2026-11-09T19:54" followed by a superscript "¹" returns "2026 19:54¹" with the shipped defaults and "2026 20:00¹" with the times switch on, the results the issue requests.

## Dependency graph

```mermaid
flowchart TD
  t_stacked_years["stacked-years"]
  t_test_page_expectations["test-page-expectations"]
  t_trailing_period["trailing-period"]
  t_test_page_expectations --> t_stacked_years
  t_test_page_expectations --> t_trailing_period
```
