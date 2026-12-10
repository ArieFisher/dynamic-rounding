---
plan_version: 1
---

# Sprint: cell-reading defects

## Intent

Three open defects change what a reader sees in a table, each from a different rule:

- [#798](https://github.com/ArieFisher/dynamic-rounding/issues/798): a pure cell that ends in its currency or percent sign and a period loses the sign. "45%." shows as "45" and "1,234 kr." as "1,000", on the extension, Sheets, and the plugin.
- [#620](https://github.com/ArieFisher/dynamic-rounding/issues/620): two years stacked on separate lines in one cell round to "2,000" above "2,000" on both table kinds of the extension, while a lone year in a cell stays as written.
- [#863](https://github.com/ArieFisher/dynamic-rounding/issues/863): Python rounds a large exact tie to the even neighbour, while JavaScript rounds it up. `round_dynamic(1234567890.5, offset=-9)` returns 1234567890 in Python and 1234567891 in Sheets.

A fourth defect sits in the test page check, the script the sessions of this sprint run to check the manual test page in a headless browser: it never finds the first table pillbox on a page, so the table that owns it fails with "no table pillbox" even when its table pillbox sits at its corner. No issue tracks it; the defect turned up while reproducing #620 for this plan.

Once this sprint merges, the sign and its period stay, stacked years read as years on every platform that shares the date reader, Python and JavaScript give the same result for every exact tie, and the test page check finds every table pillbox.

## Out of this sprint

- [#796](https://github.com/ArieFisher/dynamic-rounding/issues/796), a date-time followed by a footnote marker. It no longer reproduces on `main`: the ladder now reads dates and times with each superscript blanked. See Simplicity, item 6.
- A year inside words ("FY 2024") and a year range on one line ("2024-2025"). Both round today as numbers inside text. Nothing reported either, and each needs its own product rule.
- Stacked numbers that are not years ("125" above "126"). The extension rounds each one, and Sheets holds the cell as an identifier. That difference is outside these three defects.
- Python's reading of text. Python passes every text input through unchanged, so #798 does not reach it.

## Decisions

Recommended to the product manager on 2026-12-10. Merging this plan approves them.

- **#798: a final period stays outside the number span, for every pure cell.** "1,234 kr." becomes "1,000 kr.", "$1,234." becomes "$1,000.", "1,234." becomes "1,000.", and "45%." stays "45%.". Rejected: keep the period only after a sign, which leaves "1,234." losing its period, a second rule for one question.
- **#620: a cell whose every non-blank line is a bare year reads each line as a bare year.** "2024" above "2025" stays as written on both table kinds, as "2024" alone does. Rejected: read any line that holds only a year as a year, which would also hold "2020" under a label line ("Units" above "2020"), where 2020 can be a count.
- **#863: Python rounds an exact tie up at any size, as JavaScript does.** The shared case table gains a row with a large tie, so every suite catches a difference. Rejected: record the difference as accepted, which leaves two answers for one input.

## Design

### #798: one place decides where a pure cell's number ends

The number reader reads "45%." as the number "45." with a decimal mark and no fraction, so the ladder treats the cell as a pure cell. The number span stops its trailing run at the period, because a period is not a format mark, so the span covers the whole text and the write-back replaces the sign with the digits. The fix widens the pure cell's trailing run to end in one optional period. The identifier reader and the range pattern read the same trailing run, so the task checks each of them against the widened run in the same change. On `main`, "416-555-1234." already stays as written and each end of "12–18%." already rounds with its sign kept; the task's tests hold both results unchanged. Rejected: a special case in the write-back for a sign before a period, a second path for one rule.

### #620: widen the bare-year rule, not the placement step

The date reader reads a bare year only when the year is the whole text. The issue proposed a change in the placement step, but the placement step no longer holds a stacked-cell test on `main`, so the rule belongs in the date reader: a text whose every non-blank line is a bare year holds one date per line. The date reader is shared, so Sheets and the plugin take the same rule at the same merge. A Sheets cell holding "2024" above "2025" stays as written today through the identifier shape for grouped digits, and stays as written after the change, now as two years.

### #863: one tie rule

JavaScript rounds `absolute value / step` with `Math.round`, which rounds a tie up. Python rounds it with `round`, which rounds a tie to even, and its small addition before rounding stops working once the ratio reaches about 2 to the 24th power. The fix replaces Python's rounding of that ratio with a tie-up rounding that holds at any size. The ratio is never negative, so tie-up and tie-away-from-zero coincide.

### The test page check: a table pillbox at position zero counts as found

The check reads each table pillbox's position in the page's list of table pillboxes, and its browser wait ends only on an answer that counts as true, which a zero does not. The fix changes the answer the wait reads so that the first position counts as found, and leaves the wait's 5-second cap and every other check as they are. Rejected: skipping the first table of a page, which leaves a table the check cannot test.

### Four tasks

- `trailing-period` and `stacked-years` both change the shared library, rebuild both generated libraries, and write to the changelog's Unreleased section and the manual test page, so they share the area `shared-library` and run one after the other. Neither needs the other's code, so neither depends on the other.
- `python-large-tie` changes the Python package and the shared case table, which no other task edits, so it runs beside the other two.
- `first-pillbox-check` changes the check script alone, so it runs beside the others. The two shared-library tasks run the check on sections 2 and 25, whose tables do not own the first table pillbox, so they do not wait for it.

## Simplicity

Line counts are estimates from reading the code on `main` at 856788a, not measured.

1. **Size.** The code grows by about 6 code lines and 4 comment lines in all:
   - `trailing-period`: about 1 code line in the pure cell's trailing run and 2 comment lines; the tests add about 20 lines and the test page two cells.
   - `stacked-years`: about 4 code lines and 2 comment lines in the bare-year read in the date reader; the tests add about 20 lines and the test page one row on each table.
   - `python-large-tie`: about 1 code line changes and the unused addition before rounding may come out (item 3); the case table adds one row.
   - `first-pillbox-check`: about 2 code lines change in the check script, with no line added.
   Each change maps to one defect the Intent lists.
2. **Duplicates.** The number reader and the number span each decide where a pure cell's number ends; the `trailing-period` task makes the span's trailing run agree with the reader on a final period, in the shared pattern the identifier reader also reads, not in a copy. Python holds its own rounding, a refactor target in the capability map; merging it into the shared rounding is larger than this defect and stays out. No `refactor/` pull request goes first: each change sits inside one function.
3. **Removals.** In Python, the small addition before rounding exists to make `round` round a tie up; once the rounding rounds a tie up by itself, the `python-large-tie` task removes the addition if the case table and the Python suite pass without it, and keeps it with its reason if a case fails. The JavaScript addition stays: it corrects a ratio that floating-point error leaves just below a tie, which `Math.round` does not.
4. **Orphans.** None expected. If Python's addition comes out, its constant goes with it.
5. **Bounds.** No walk, wait, retry, count, or queue is added. The check's wait for a table pillbox keeps its 5-second cap, at which the table fails. The bare-year read splits a cell's text into lines once, linear in the cell's length. The widened trailing run adds one optional character, with no nested quantifier.
6. **Current behavior.** Run on `main` at 856788a:
   - Through the plugin library with the shipped defaults, "45%." returns "45", "1,234 kr." and "1,234 €." return "1,000", "$1,234." returns "$1,000", and "45%" returns "45%". Through the Sheets library, `ROUND_DYNAMIC("45%.")` returns "45" and `ROUND_DYNAMIC("1,234 kr.")` returns "1,000".
   - Through the extension in headless Chromium, on a page holding a native table and a grid whose cell holds "2024" and "2025" in two `<div>` elements, both cells show "2,000 2,000" after a press on the table pillbox; a cell holding "2024" alone stays as written. Through the Sheets library, `ROUND_DYNAMIC("2024\n2025")` returns the text unchanged.
   - In Python, `round_dynamic(1234567890.5, offset=-9)` returns 1234567890.0 and `round_dynamic(16777216.5, offset=-7)` returns 16777216.0; through the Sheets library the same calls return 1234567891 and 16777217.
   - The test page check, run against a copy of the manual test page whose section 1 holds an expected-value comment, fails section 1's table with "no table pillbox at its top-right corner after 5000 ms". A copy of the check whose wait reads the position plus one passes the same table.
   - #796 does not reproduce: through the plugin library, "2026-11-09T19:54" followed by a superscript "¹" returns "2026 19:54¹" with the shipped defaults and "2026 20:00¹" with the times switch on, the results the issue requests.

## Dependency graph

```mermaid
flowchart TD
  t_first_pillbox_check["first-pillbox-check"]
  t_python_large_tie["python-large-tie"]
  t_stacked_years["stacked-years"]
  t_trailing_period["trailing-period"]
```
