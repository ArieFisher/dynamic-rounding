---
plan_version: 2
---

# Sprint: cell-reading defects

## Intent

Two open defects change what a reader sees in a table, each from a different rule:

- [#798](https://github.com/ArieFisher/dynamic-rounding/issues/798): a pure cell that ends in its currency or percent sign and a period loses the sign. "45%." shows as "45" and "1,234 kr." as "1,000", on the extension, Sheets, and the plugin.
- [#620](https://github.com/ArieFisher/dynamic-rounding/issues/620): two years stacked on separate lines in one cell round to "2,000" above "2,000" on both table kinds of the extension, while a lone year in a cell stays as written. The plugin rounds the same cell, which a markdown table writes as `2024<br>2025`.

Each fix on the extension is checked on the manual test page in a headless browser, through the test page check, on the section that holds its shape: section 2 for #798 and section 25 for #620. Neither section holds expected values the check can read today, so a first task writes them.

Once this sprint merges, the sign and its period stay, an identifier followed by a period stays as written, stacked years read as years on the extension, Sheets, and the plugin, and the test page check passes on sections 2 and 25, each run alone.

## Out of this sprint

- [#796](https://github.com/ArieFisher/dynamic-rounding/issues/796), a date-time followed by a footnote marker. It no longer reproduces on `main`: the ladder now reads dates and times with each superscript blanked. See Simplicity, item 6.
- A year inside words ("FY 2024") and a year range on one line ("2024-2025"). Both round today as numbers inside text. Nothing reported either, and each needs its own product rule.
- A year range whose dash ends its first line ("2024–" above "2025"). It shows "2,000–" above "2,000" today and after this sprint, because its first line is not a bare year. #620 states this shape as the consequence of the defect, and it needs the product rule a year range on one line needs.
- A lone year followed by a period ("2024."). It shows "2,000" today and "2,000." after this sprint, while "2024" stays as written.
- Stacked numbers that are not years ("125" above "126"). The extension and the plugin round each one, and Sheets holds the cell as an identifier. That difference is outside these two defects.
- A table pillbox that stays put after a layout shift when one run of the test page check presses a table above it ([#1021](https://github.com/ArieFisher/dynamic-rounding/issues/1021)). Run as `2 25`, the check fails on section 25's grid, whose top edge then sits 23 pixels from its table pillbox against a tolerance of 20. Whether the cause is the table pillbox view's placement or the check is not established. Every task of this sprint runs the check on one section per run, which passes.
- Python's reading of text. Python passes every text input through unchanged, so #798 does not reach it.

## Decisions

Recommended to the product manager on 2026-12-10, except the two that state the product manager set them. The product manager approves them all by merging this plan.

- **#798: a final period stays outside the number span, for every pure cell.** "1,234 kr." becomes "1,000 kr.", "$1,234." becomes "$1,000.", "1,234." becomes "1,000.", and "45%." stays "45%.". The same holds when a bracket or whitespace follows the period: "(45%.)" stays "(45%.)", and a markdown cell written `| 45%. |`, whose text ends in a space, keeps its sign. Rejected: keep the period only after a sign, which leaves "1,234." losing its period, a second rule for one question.
- **#798: an identifier followed by a final period stays as written.** Set by the product manager on 2026-12-10. Today "416 555 1234." shows "400 550 1,000.", "978-0-306-40615-7." shows "1,000-0-300-40,000-7.", and "2024 12." shows "2,000 10.", while each stays as written without its period. After the change each stays as written with its period too: a final period never changes how a cell reads.
- **#798: two shapes that no table is known to hold change with a switch off.** A sign after a leading period (".$5") shows "0.50" today, and stays as written with the currency switch off; after the change it shows "0.5" under both. A percent sign after a period with no fraction ("47.%") shows "45%" today, and stays as written with the percent switch off; after the change it shows "45.%" under both. Each follows from one rule in the Design, and holding either shape would keep code for it alone. Rejected: keep the test for a sign inside a number span, which after the change serves ".$5" alone.
- **#620: a cell whose every non-blank line is a bare year reads each line as a bare year.** "2024" above "2025" stays as written on both table kinds, as "2024" alone does. A year outside 1900 to 2099 is not a bare year, so "2024" above "2100" rounds on the extension, as today. Rejected: read any line that holds only a year as a year, which would also hold "2020" under a label line ("Units" above "2020"), where 2020 can be a count.
- **#620 on the plugin: a `<br>` tag in a markdown table cell is a line break between two text pieces.** Set as a task of this sprint by the product manager on 2026-12-10; the rule and its limits are recommended. `2024<br>2025` stays as written. `125<br>126` still shows `150<br>150`, as each number in its own text piece does on the extension. A value written across the tag is a split value and stays as written: `June 21,<br>2020` shows `June 20,<br>2,000` today. The rule covers `<br>`, `<br/>`, and `<br />` in any case, outside a markup range, and it reads the reply block's markdown text: how a surface draws the tag is no part of it. Rejected: read the tag in the date reader, because the core reads no source.
- **#620 on the plugin: the text table step holds its own test for a split value.** The extension's placement step answers the same question, and the convention is one function for one question. The placement step reads the extension's record of a cell's text pieces, and neither it nor the two functions it calls sit among the shared library files. Sharing it would add about 80 lines to the Sheets library, which has no text pieces, to replace a test of about 3 lines. Rejected: move the placement step into the shared library files.

## Design

### Expected values the test page check can read

The test page check reads a section's expected values from an HTML comment, one `<input> -> <output>` line per cell: the input is the cell's text as the check reads it (the cell's shown text with each whitespace run turned into one space), and the output is the text the cell shows after a press on the table pillbox under the shipped defaults. Section 2 holds no such comment, and section 25's comment holds notes for a person ("125 above 126 -> each rounds, both tables"), which the check reads as cell text no cell holds. The `test-page-expectations` task writes both comments in the form the check reads, from what the cells show on `main`, so the check passes on each section, run alone, before either fix. Each fix then adds the lines for its own new cells. Rejected: each fix task writing its section's whole comment, because a failed line would then not show whether its expected value was wrong before the fix or the fix changed the cell.

### #798: one rule for where a pure cell's number ends

The number reader reads "45%." as the number "45." with a decimal mark and no fraction, so the ladder treats the cell as a pure cell. The number span stops its trailing run at the period, because a period is not a format mark, so the span covers the whole text and the write-back replaces the sign with the digits.

The fix lets the trailing run hold one period: format marks and a closing bracket, then at most one period, then format marks and a closing bracket again. The second run of marks is needed. The plugin passes a markdown cell with the spaces between its pipes, so `| 45%. |` reaches the ladder as " 45%. ", and a bracketed number can hold its period inside the bracket ("(45%.)"). With a run that only ends in a period, both cells still lose the sign.

Three readers share the trailing run today, and two take the period:

- The number span takes it, which is the first decision.
- The identifier reader's test of whether an identifier fills its cell takes it, which is the second decision.
- The test of whether a sign touches a number's digits keeps the run with no period. In every cell above, the sign stands before the period, so that test needs none. With the period, the test would read the sign of the next amount as touching a number that ends a sentence: "Rate 1.25. $5 fee" would show "Rate 1.50. $5 fee". This is why "47.%" changes with the percent switch off, in the third decision.

Both runs are built from the one list of marks, so no mark is listed twice.

After the change, a number span holds a sign only after a leading period (".$5"). The test that reads a sign inside a number span was added for "45%." and "1,234 kr." with a switch off; it has no other case left, and it comes out with its comment, which is the rest of the third decision.

One extension test states the defect as its expected result: "45%." with the percent switch on becomes "45". The task reverses it. On `main`, "416-555-1234." already stays as written and each end of "12–18%." already rounds with its sign kept; the task's tests hold both results unchanged. Rejected: a special case in the write-back for a sign before a period, a second path for one rule. Rejected: one widened run for all three readers, for the sentence above.

### #620: widen the bare-year rule, not the placement step

The date reader reads a bare year only when the year is the whole text. #620 holds a proposal to change the placement step, but the placement step no longer holds a stacked-cell test on `main`, so the rule belongs in the date reader: a text whose every non-blank line is a bare year holds one date per line. A footnote marker or a superscript digit beside a year stays part of its line, as it is for a lone year.

The date reader is shared, so Sheets takes the rule at the same merge. A Sheets cell holding "2024" above "2025" stays as written today through the identifier shape for grouped digits, and stays as written after the change, now as two years. One stacked form changes in Sheets: "2024*" above "2025*" shows "2,000*" above "2,000*" today and stays as written after the change. The changelog entry states that form. The plugin takes the rule only once its cell text holds a line break, which is the next design.

Two extension tests state the defect as their expected result: stacked years on a grid round "as on a native table", and the lens preview samples of that grid hold 2024 and 2025. The task reverses both. Stacked years then leave the lens preview samples, as a lone year does. The extension's README states that a year above a year rounds and points to #620; the task rewrites that line. The vocabulary holds no row for a bare year, and the rule now has two forms, so the task adds the row.

### #620 on the plugin: a `<br>` tag separates two text pieces

A markdown table row is one line, so a markdown cell holds no line break, and a `<br>` tag stands for one. The markdown adapter passes the tag to the ladder as text today, so `2024<br>2025` reads as two numbers inside text, and the bare-year rule above reads one line.

The markdown adapter presents each `<br>` tag outside a markup range as a line break of the tag's own length in the cell's classified text. Every position then still counts in the reply block's text, so each patch lands where it does today. A `<br>` tag then separates two text pieces, which is the vocabulary's definition of a text piece, and the plugin takes the two rules the extension holds for text pieces:

- A cell whose digits sit in more than one text piece is not digit groups split by whitespace. The markdown adapter states that fact for each cell, as the extension does from its record of the cell's text pieces, so `125<br>126` still rounds each number.
- A value whose characters sit across a tag is a split value and stays as written. The text table step drops each stretch that overlaps a tag; without that test, the patch for a date read across the tag would replace the tag.

The last decision holds the reason the text table step has its own test. The manual test of the plugin runs on the plugin test prompt, so the task adds a cell of stacked years to that table.

### Four tasks

- `test-page-expectations` changes the manual test page alone. It runs first.
- `trailing-period` and `stacked-years` each depend on it, because each adds its cells' lines to a comment it writes and runs the check on that section. Neither needs the other's code, so neither depends on the other.
- `plugin-line-break` depends on `stacked-years`: `2024<br>2025` stays as written only once the plugin library holds the bare-year rule for each line.
- The three fix tasks share the area `cell-reading`, so one runs at a time. `trailing-period` and `stacked-years` both change the shared library, rebuild both generated libraries, and write to the changelog's Unreleased section and the manual test page. `plugin-line-break` and `trailing-period` both write to the plugin's suite, and all three write to the vocabulary.

## Simplicity

Line counts are estimates. Each comes from a prototype of the change on `main` at 856788a, run through the suites and then discarded, not from the final code.

1. **Size.** The shared library grows by about 2 code lines, and the plugin by about 13:
   - `test-page-expectations`: no code; two HTML comments of about 30 lines in all, one line for each of the 19 cells of section 2 and the 8 cells of section 25 that hold a value.
   - `trailing-period`: 1 code line added for the second run of marks, and 1 code line and 2 comment lines removed with the test for a sign inside a number span, so the code does not grow; about 4 comment lines change. The tests add about 30 lines and the test page one row.
   - `stacked-years`: about 2 code lines more in the bare-year read in the date reader, where 9 lines replace 7, and about 3 comment lines changed in the date reader and the ladder. The tests add about 20 lines and the test page one row on each table.
   - `plugin-line-break`: about 13 code lines and 5 comment lines in the markdown adapter and the text table step. The tag presented as a line break serves stacked years; the fact that digits sit in more than one text piece keeps `125<br>126` rounding; the split value test keeps a value across a tag as written. The tests add about 30 lines and the plugin test prompt one row.
2. **Duplicates.**
   - The number reader and the number span each hold a rule for where a pure cell's number ends. The `trailing-period` task makes the span's trailing run agree with the reader on a period, in the pattern the identifier reader also reads, not in a copy.
   - Section 25's tester's notes and its comment state the same expected results, one for a person and one for the check. The tester's notes stay, because the check reads only the comment.
   - The extension's placement step and the text table step's test for a split value answer one question. The last decision holds the reason both stay.
   - No `refactor/` pull request goes first: each change to the shared library sits inside one function.
3. **Removals.** The plugin half of the stacked-years test moved to `plugin-line-break`, where a markdown cell can hold the shape. The changelog entry of `stacked-years` holds only the form whose Sheets result changes. Nothing else comes out without losing a requirement.
4. **Orphans.** The test for a sign inside a number span, with its comment. `trailing-period` removes both; the third decision holds the one shape that test still serves.
5. **Bounds.** No wait, retry, count, or queue is added.
   - The widened trailing run adds one optional period between two runs of marks. A period starts no mark, so each character has one way to match, and the match time stays in step with the text's length.
   - The bare-year read splits a cell's text into lines once, in time in step with the cell's length.
   - The markdown adapter reads each cell's text once for its tags. The text table step tests each stretch against the cell's tags; both lists stand in text order, so the test is one walk over the two, with no cap. An acceptance test holds a cell of 5,000 stacked years under one second.
6. **Current behavior.** Run on `main` at 856788a:
   - Through the plugin library with the shipped defaults, "45%." returns "45", "1,234 kr." and "1,234 €." return "1,000", "$1,234." returns "$1,000", "(45%.)" returns "(45)", and "45%" returns "45%". Through the markdown adapter and the text table step, `| 45%. |` returns `| 45 |`. Through the Sheets library, `ROUND_DYNAMIC("45%.")` returns "45" and `ROUND_DYNAMIC("1,234 kr.")` returns "1,000".
   - Through the plugin library, "416 555 1234." returns "400 550 1,000.", "978-0-306-40615-7." returns "1,000-0-300-40,000-7.", and "2024 12." returns "2,000 10."; each returns unchanged without its period.
   - Through the plugin library, "Rate 1.25. $5 fee" returns "Rate 1.5. $5 fee", ".$5" returns "0.50", and "47.%" returns "45%"; with both sign switches off, ".$5" and "47.%" return unchanged and "Room 1234. $5 off" returns "Room 1,000. $5 off".
   - Under the prototype of the trailing run, a search of every text of up to six characters and signs found a sign inside a number span only after a leading period.
   - Through the extension in headless Chromium, on a page holding a native table and a grid whose cell holds "2024" and "2025" in two `<div>` elements, both cells show "2,000 2,000" after a press on the table pillbox; a cell holding "2024" alone stays as written. On a copy of section 25 with the rows added, "2024" above "2025" shows "2,000 2,000" and "2024–" above "2025" shows "2,000– 2,000" on both tables.
   - Through the Sheets library, `ROUND_DYNAMIC("2024\n2025")` returns the text unchanged, and `ROUND_DYNAMIC("2024*\n2025*")` returns "2,000*\n2,000*".
   - Through the markdown adapter and the text table step, `2024<br>2025` returns `2,000<br>2,000`, `125<br>126` returns `150<br>150`, and `June 21,<br>2020` returns `June 20,<br>2,000`.
   - `node chrome-extension/tests.js` passes with the three tests that state the defects: "45%." becomes "45", years on separate lines round on a grid, and the lens preview samples hold 2024 and 2025.
   - `node scripts/check-test-page.js 2 25` stops on section 2 with "found 1 tables and 0 expected values", and fails every line of section 25 on both tables with "no cell holds", e.g. "no cell holds \"125 above 126\"". With one line written for each cell from what the cell shows, every cell of each table has its own text, and section 25's native table and grid show the same text in every cell, so one comment serves both.
   - #796 does not reproduce: through the plugin library, "2026-11-09T19:54" followed by a superscript "¹" returns "2026 19:54¹" with the shipped defaults and "2026 20:00¹" with the times switch on, the results the issue requests.

## Dependency graph

```mermaid
flowchart TD
  t_plugin_line_break["plugin-line-break"]
  t_stacked_years["stacked-years"]
  t_test_page_expectations["test-page-expectations"]
  t_trailing_period["trailing-period"]
  t_stacked_years --> t_plugin_line_break
  t_test_page_expectations --> t_stacked_years
  t_test_page_expectations --> t_trailing_period
```
