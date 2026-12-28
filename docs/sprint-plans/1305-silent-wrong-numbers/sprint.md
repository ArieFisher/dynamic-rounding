---
plan_version: 1
---

# Sprint: silent wrong numbers

## Intent

On 2026-12-28 the repository holds 33 open issues. This sprint fixes 8 of them: 7 where a user reads a wrong number, a changed label, or an unrounded table with no sign of the cause, and 1 plugin failure in the same file as two of the 7.

Once this sprint ends:

1. A label such as "2024_01" stays as written in Google Sheets, the extension, and the plugin.
2. With the percent switch off, "12%–18" keeps both ends.
3. `num_top` takes a whole number of 1 or more, and any other value returns an error that names it.
4. A CSV number in quotes rounds whole when a space comes before the opening quote.
5. The plugin keeps the digits of a link whose address holds parentheses, and a backslash before several backticks no longer stops it.
6. A code block that opens on a list marker line no longer hides the tables after it from the plugin.
7. A column that a page takes out and puts back gets its original numbers back.

## Every open issue, routed

| Issue | Route |
| --- | --- |
| [#1300](https://github.com/ArieFisher/dynamic-rounding/issues/1300) number before an underscore | Task `number-before-underscore` |
| [#1289](https://github.com/ArieFisher/dynamic-rounding/issues/1289) percent sign on the first end of a range | Task `range-percent-sign` |
| [#1301](https://github.com/ArieFisher/dynamic-rounding/issues/1301) `num_top` that is not a number | Task `num-top-check` |
| [#1194](https://github.com/ArieFisher/dynamic-rounding/issues/1194) space before a quoted CSV number | Task `csv-quote-space` |
| [#1211](https://github.com/ArieFisher/dynamic-rounding/issues/1211) backslash before backticks, [#1244](https://github.com/ArieFisher/dynamic-rounding/issues/1244) parentheses in a link's address | Task `plugin-cell-markup` |
| [#1195](https://github.com/ArieFisher/dynamic-rounding/issues/1195) code block on a list marker line | Task `plugin-list-fences` |
| [#1230](https://github.com/ArieFisher/dynamic-rounding/issues/1230) column taken out and put back | Task `returning-column` |
| [#889](https://github.com/ArieFisher/dynamic-rounding/issues/889), [#1104](https://github.com/ArieFisher/dynamic-rounding/issues/1104), [#1108](https://github.com/ArieFisher/dynamic-rounding/issues/1108), [#1110](https://github.com/ArieFisher/dynamic-rounding/issues/1110), [#1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193), [#1212](https://github.com/ArieFisher/dynamic-rounding/issues/1212), [#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231), [#1235](https://github.com/ArieFisher/dynamic-rounding/issues/1235), [#1246](https://github.com/ArieFisher/dynamic-rounding/issues/1246), [#1267](https://github.com/ArieFisher/dynamic-rounding/issues/1267), [#1269](https://github.com/ArieFisher/dynamic-rounding/issues/1269) | Stay open for a later sprint. A sprint session can deliver each one |
| [#1009](https://github.com/ArieFisher/dynamic-rounding/issues/1009), [#1116](https://github.com/ArieFisher/dynamic-rounding/issues/1116), [#1117](https://github.com/ArieFisher/dynamic-rounding/issues/1117), [#1137](https://github.com/ArieFisher/dynamic-rounding/issues/1137), [#1279](https://github.com/ArieFisher/dynamic-rounding/issues/1279), [#1297](https://github.com/ArieFisher/dynamic-rounding/issues/1297), [#1298](https://github.com/ArieFisher/dynamic-rounding/issues/1298), [#942](https://github.com/ArieFisher/dynamic-rounding/issues/942) | A person, on `main`. Each changes a protected path, and the sprint session workflow publishes no such change |
| [#1118](https://github.com/ArieFisher/dynamic-rounding/issues/1118), [#1119](https://github.com/ArieFisher/dynamic-rounding/issues/1119), [#1170](https://github.com/ArieFisher/dynamic-rounding/issues/1170), [#1198](https://github.com/ArieFisher/dynamic-rounding/issues/1198), [#1215](https://github.com/ArieFisher/dynamic-rounding/issues/1215), [#1239](https://github.com/ArieFisher/dynamic-rounding/issues/1239) | A person, on `main`. Each changes a skill |

The product manager asked for fewer than the 19 issues a sprint session can deliver. The 8 hold every one of the 19 rated above low priority, and the low ones that change what a user reads with no sign of it. [#1211](https://github.com/ArieFisher/dynamic-rounding/issues/1211) joins because its fix sits beside the one for [#1244](https://github.com/ArieFisher/dynamic-rounding/issues/1244). [#1246](https://github.com/ArieFisher/dynamic-rounding/issues/1246) also gives a wrong result, and waits because it needs a cell merged down more than 1,000 rows.

## Decisions

Each decision is recommended. Merging this plan approves them all.

- **Each issue's recommended option stands,** except where a line below narrows or widens it.
- **[#1300](https://github.com/ArieFisher/dynamic-rounding/issues/1300): an underscore after a number holds that number alone.** The cell's other numbers still round. An existing assertion shows the cost: in "Rate 416-555-1234_", the last group now stays, and the first two still round.
- **[#1289](https://github.com/ArieFisher/dynamic-rounding/issues/1289): "12%-18" is a range, and "5% -18" is not.** With a space before the hyphen and none after, the hyphen reads as a minus sign. The currency switch already treats "$5 -18" this way.
- **[#1301](https://github.com/ArieFisher/dynamic-rounding/issues/1301): Python takes the same rule.** Python also ignores the top offset at 0 or -1 with no error, so the rule ships on both. In Google Sheets, a blank takes the default, and a number typed as text counts. In Python, text raises an error, as text for an offset does today. The extension offers no control for this value.
- **[#1301](https://github.com/ArieFisher/dynamic-rounding/issues/1301): a formula that passes 0, a negative number, a fraction, or TRUE now returns an error.** Today 1.5 acts as 2, and TRUE acts as 1.
- **[#1194](https://github.com/ArieFisher/dynamic-rounding/issues/1194): spaces count before the quote alone, and in CSV alone.** The step that keeps TSV columns aligned counts from the start of a field's text, so a skipped space in TSV would need more code. That difference is forced.
- **[#1195](https://github.com/ArieFisher/dynamic-rounding/issues/1195): list markers alone.** The issue also names block quote marks. A code block in a block quote hides no later table today, because the plugin misses its closing fence too. A table in a block quote also stays as written today, so a CSV block there stays consistent.
- **[#1230](https://github.com/ArieFisher/dynamic-rounding/issues/1230): only the records of cells outside the table carry over.** Every record of a cell still in the table goes with the old registry entry, as now.

## Design

### Underscores

The number pattern checks the character before a number. The check for the character after it goes before the digits, as one look ahead over the whole digit run. A check after the digits fails twice. The pattern can give up the last digit and match "1234" in "12345_east". It also retries at every length: a prototype took 124 ms on a run of 20,000 digits, and the check before the digits took under 1 ms. The check must cover a spaced run too, or "12 345_east" becomes "10 345_east".

### Percent signs in a range

Percent has a pattern for a sign after a number and none for a sign before it. The currency pattern for a sign before a number cannot serve, because it also accepts a sign with no range between, as in "$ 18". For percent, "5% 18" is two values. The new pattern requires the join of a range, and reads at most the characters `SIGN_LOOKBACK_CHARS` allows.

### Links, code spans, and lists in the plugin

These two tasks follow part of the CommonMark specification, version 0.31.2.

| Rule | In scope | Out of scope |
| --- | --- | --- |
| Links, link destination | Balanced parentheses, backslash-escaped parentheses, a nesting limit of 32 | A destination in angle brackets, a parenthesis inside a title |
| Code spans, backtick string | An escaped backtick is a plain character, and the run starts at the next backtick | Everything else, which already works |
| List items, basic case | Markers `-`, `+`, `*`, and 1 to 9 digits then `.` or `)`; 1 to 4 spaces after the marker; several markers on one line | A list item that ends before its closing fence |

The specification asks for at least three levels of parentheses and allows a limit. The limit of 32 bounds the scan of a cell that holds thousands of opening parentheses.

An unclosed fence in a list item covers the rest of the reply, as one at the start of a line does today.

### A column that comes back

On a shape change, the controller restores the cells in the table, then discards the registry entry with every original in it. A cell the page has taken out keeps its simplified text and loses its original. The fresh registry entry therefore takes over the old entry's records, less each record of a cell still in the table. The records sit in a weak map, so the browser frees a record once the page drops its cell.

One limit remains. When the user turns the table off while the column is out, a column that comes back shows simplified numbers until the next action on the table, because nothing watches a table that is off. That action restores them. A table that leaves the registry still loses its records.

### Order

- `number-before-underscore` goes first. It changes the pattern every platform reads, and it shares a source file with `range-percent-sign` and the changelog's Unreleased section with `num-top-check`.
- `plugin-list-fences` follows `plugin-cell-markup`, which edits the same adapter, and `csv-quote-space`, which edits the same list of known limits in the plugin's README.
- `returning-column` shares no source with another task. It alone adds a section to the manual test page; the other tasks add rows to existing sections.
- Several tasks rebuild the two generated libraries, in different parts of them. A conflict session covers a collision there or in `docs/code-reasons.md`.

No task file holds an agent, so the sprint controller assigns one to each task.

## Acceptance tests for every task

Each task file points here:

- Every new test of changed behavior fails on the task's base commit and passes with the change. Tests of behavior that must not change pass on both.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass.
- `node scripts/comment-pointers.js --check` passes.
- `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- `node scripts/check-test-page.js` passes on each section of the manual test page the task changes.
- The change edits no path the publish step of `.github/workflows/sprint-session.yml` lists as protected.
- The pull request closes each issue the task file names.

## Simplicity

Measured on a prototype of all 8 fixes on `main` at e8b8ae7, run through the suites and then discarded.

1. **Altitude.** Each fix sits in the rule that causes the defect: the shared number pattern, the shared percent test, the shared CSV reader, the parameter reads, the plugin's markdown scan, and the controller's shape check.
2. **Size.** The product sources grow by 38 lines, 55 added and 17 removed, before most comments, tests, generated files, and the Python part of `num-top-check`:
   - `number-before-underscore`: 1 line more.
   - `range-percent-sign`: 4 lines more, for the sign before a number.
   - `num-top-check`: 12 lines more in the Sheets entry source, for the check and its error. The Python part is about 5 lines (estimate).
   - `csv-quote-space`: 2 lines more.
   - `plugin-cell-markup`: 1 line more.
   - `plugin-list-fences`: 2 lines more.
   - `returning-column`: 16 lines more, 10 of them two accessors in the application model, for the records that carry over. A session can find a smaller form.
3. **Reuse and duplicates.** `number-before-underscore` reuses the group shape pattern. `range-percent-sign` reuses the range join and the leading and trailing runs. `num-top-check` shares the read of a one-cell array and of text with the offsets, so neither copies it. `plugin-list-fences` turns the markers into spaces and calls the existing fence test.
4. **Removals.** `plugin-cell-markup` removes the flag for an escaped run, because the run now starts after the escaped backtick. The block quote part of [#1195](https://github.com/ArieFisher/dynamic-rounding/issues/1195) came out.
5. **Orphans.** The prototype leaves none. Each task checks again.
6. **Efficiency and bounds.**
   - The underscore check reads each digit run once more.
   - The percent check reads at most `SIGN_LOOKBACK_CHARS` characters before a number.
   - The scan of a link's address stops at 32 open parentheses and leaves the text as no link. A cell of 40,000 link openings took 27 ms.
   - `returning-column` looks up each cell of the table once per shape change. The simplification that follows already reads every cell.
7. **Vocabulary.** The tasks touch "identifier", "number span", "field", "delimited text", "labeled block", "markup range", "originals", "registry", "shape change", "shape check", "top band", and "num_top". None needs a new row. "List marker", "code span", and "link destination" are markdown's own terms.
8. **Current behavior.** Each defect reproduces on `main` at e8b8ae7:
   - [#1300](https://github.com/ArieFisher/dynamic-rounding/issues/1300): "12345_east" becomes "10,000_east" in the Sheets library and in the plugin's text table step.
   - [#1289](https://github.com/ArieFisher/dynamic-rounding/issues/1289): with the percent switch off, the test holds 12 and not 18 in "12%–18", "12% to 18", and "12%-18".
   - [#1301](https://github.com/ArieFisher/dynamic-rounding/issues/1301): with offsets 0 and -1, `num_top` "abc", 0, or -1 gives `[4400000, 980000, 42000]` for `[4428910, 983321, 42109]`, where 1 gives `[4000000, 980000, 42000]`. Python gives the same at 0 and -1, and raises `TypeError` for text.
   - [#1194](https://github.com/ArieFisher/dynamic-rounding/issues/1194): the row `B, "5,236,111"` becomes `B, "5,250,100"`.
   - [#1211](https://github.com/ArieFisher/dynamic-rounding/issues/1211): a cell holding a backslash and two backticks makes the adapter throw.
   - [#1244](https://github.com/ArieFisher/dynamic-rounding/issues/1244): `[12,345](https://x.test/a_(b))` becomes `[10,000](https://x.test/a_(b))`.
   - [#1195](https://github.com/ArieFisher/dynamic-rounding/issues/1195): a `csv` block on a list marker line and the markdown table after it both stay as written. The same block in a block quote leaves the later table simplified.
   - [#1230](https://github.com/ArieFisher/dynamic-rounding/issues/1230): in headless Chromium, a column of 98,765 and 87,654 that comes back shows 100,000 and 90,000 after the press that turns the table off.
   - With the prototype, all 8 give the result under "Intent". The Sheets, doc example, and plugin suites pass. Three assertions of the extension suite fail: the "416-555-1234_" one under "Decisions", and two that hold `returning-column` to its rule on cells still in the table, which the prototype did not meet. `returning-column` must leave both unchanged and passing.

## Dependency graph

```mermaid
flowchart TD
  t_csv_quote_space["csv-quote-space"]
  t_num_top_check["num-top-check"]
  t_number_before_underscore["number-before-underscore"]
  t_plugin_cell_markup["plugin-cell-markup"]
  t_plugin_list_fences["plugin-list-fences"]
  t_range_percent_sign["range-percent-sign"]
  t_returning_column["returning-column"]
  t_number_before_underscore --> t_num_top_check
  t_csv_quote_space --> t_plugin_list_fences
  t_plugin_cell_markup --> t_plugin_list_fences
  t_number_before_underscore --> t_range_percent_sign
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 7 of 7 tasks done
> - 27m elapsed
> - 7 tries · 1h 6m agent time

```mermaid
flowchart TD
  t_csv_quote_space["csv-quote-space<br/>merged · #1308"]
  t_num_top_check["num-top-check<br/>merged · #1317"]
  t_number_before_underscore["number-before-underscore<br/>merged · #1313"]
  t_plugin_cell_markup["plugin-cell-markup<br/>merged · #1314"]
  t_plugin_list_fences["plugin-list-fences<br/>merged · #1319"]
  t_range_percent_sign["range-percent-sign<br/>merged · #1320"]
  t_returning_column["returning-column<br/>merged · #1316"]
  t_number_before_underscore --> t_num_top_check
  t_csv_quote_space --> t_plugin_list_fences
  t_plugin_cell_markup --> t_plugin_list_fences
  t_number_before_underscore --> t_range_percent_sign
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_csv_quote_space,t_num_top_check,t_number_before_underscore,t_plugin_cell_markup,t_plugin_list_fences,t_range_percent_sign,t_returning_column done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [number-before-underscore](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1305-silent-wrong-numbers/tasks/number-before-underscore.md) | merged · #1313 | 1 | 9m | Claude Code |
| [csv-quote-space](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1305-silent-wrong-numbers/tasks/csv-quote-space.md) | merged · #1308 | 1 | 5m | Claude Code |
| [plugin-cell-markup](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1305-silent-wrong-numbers/tasks/plugin-cell-markup.md) | merged · #1314 | 1 | 11m | opencode |
| [returning-column](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1305-silent-wrong-numbers/tasks/returning-column.md) | merged · #1316 | 1 | 12m | Claude Code |
| [num-top-check](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1305-silent-wrong-numbers/tasks/num-top-check.md) | merged · #1317 | 1 | 7m | opencode |
| [range-percent-sign](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1305-silent-wrong-numbers/tasks/range-percent-sign.md) | merged · #1320 | 1 | 14m | opencode |
| [plugin-list-fences](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1305-silent-wrong-numbers/tasks/plugin-list-fences.md) | merged · #1319 | 1 | 5m | Claude Code |
| **Total** | 7 done | 7 | 1h 6m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

### Manual tests

- [ ] Open section 2 of the manual test page, press the table pillbox, and check that the Range row shows "13%–18" and the Range, second end row shows "13–18%". Turn the percent switch off and check that both rows keep their numbers as written. (#1320)
- [ ] On `docs/test-pages/test-tables-1.html`, section 57: press the table pillbox, press the button, wait a second, and press the button again. The Returns column shows rounded numbers. Press the table pillbox again: the column shows 98,765, 87,654, and 65,432. (#1316)
- [ ] Run the plugin test prompt in `claude-code-plugin/README.md` in Claude Code: the link whose target holds parentheses and the code span after a backslash before two backticks keep their digits, and the table matches the expected text under the prompt. (#1314)

## Session lines

- [run number-before-underscore v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52398161927), published: Sprint session in run mode: 36 turns, 7m, on `claude-opus-5-6` at medium effort.
- [run csv-quote-space v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52398164601), published: Sprint session in run mode: 33 turns, 4m, on `claude-opus-5-6` at medium effort.
- [run plugin-cell-markup v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52398167533), published: Sprint session in run mode: 69 turns, 9m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run returning-column v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52398170381), published: Sprint session in run mode: 51 turns, 10m, on `claude-opus-5-6` at medium effort.
- [run num-top-check v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52399986689), published: Sprint session in run mode: 47 turns, 5m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run range-percent-sign v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52399989140), published: Sprint session in run mode: 94 turns, 12m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run plugin-list-fences v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52400421897), published: Sprint session in run mode: 22 turns, 3m, on `claude-opus-5-6` at medium effort.

## Sprint skill retro

Read from the sprint dashboard, the run records, each session's output folder, and the commits on `main`. Every task ended on its first try, with no retry, conflict session, replan, or halt, so no change would have saved a try or a halt. The first change below would have shortened the sprint. The other two would have saved work inside `number-before-underscore`, by an amount the records do not show.

1. **Chain two tasks only where they are expected to edit the same lines.** The sprint-plan skill chains tasks that edit the same files, and since [#1304](https://github.com/ArieFisher/dynamic-rounding/pull/1304) it exempts refactor passes alone. This sprint's fixes show the same pattern as those passes.
   - **Time:** `range-percent-sign` waited for `number-before-underscore`, started at 22:33:13 UTC, and merged last, at 22:49:12. The other six tasks had merged by 22:43:54.
   - **Conflicts:** The six changes other than `num-top-check` merge with no conflict on b7db80f8, the commit the sprint started from, although several rewrite the same generated libraries. The merged result passes the Sheets build check and the four JavaScript suites (checked by replaying the commits with git). `range-percent-sign` and `plugin-list-fences` each pass them alone on that commit too.
   - **The dependency that held:** `num-top-check` without `number-before-underscore` conflicts in one file, the changelog, where both add to the Unreleased section.
   - **Estimate:** With that one dependency kept, the sprint would have ended at about 22:43, 6 minutes sooner, for about the same agent time.
   - **Limit of the check:** The chained sessions saw the changes before theirs. Sessions that run side by side could overlap more.

2. **Run each acceptance check on `main` before the plan is final.** Every task had to pass the test page check on each section it changed. Section 6 could not pass, because all 13 of its expected values were prose, such as "the negative rounds, sign kept", and the check compares exact text. `number-before-underscore` rewrote the section's expected values, which its task file did not mention.
   - **What remains:** At the sprint's start, 7 more of the page's 56 sections stated some results as prose, and 29 held no expected value, which the check also rejects. These counts come from reading the page with the check's own line pattern, not from running the check.

3. **Try a planned mechanism on inputs the task's cases do not list.** The plan prescribed a check before the digits for [#1300](https://github.com/ArieFisher/dynamic-rounding/issues/1300), and its prototype passed. The session found two gaps ([#1313](https://github.com/ArieFisher/dynamic-rounding/pull/1313)).
   - **A wrong number:** The planned check passes all nine cases in the task file, and still rounds the middle group of "1 234 567_east" (checked with a pattern built from the plan's description). The cases held a number of two groups and none of three. The session replaced the mechanism.
   - **A cost nobody approved:** `_Total 12,345_` in a markdown table no longer rounds in the plugin. The plan's decisions do not name that cost, so it reached the product manager only in the pull request and in [#1309](https://github.com/ArieFisher/dynamic-rounding/issues/1309).

Two open issues that the plan left for a person are already done: #1304 made the changes that [#1297](https://github.com/ArieFisher/dynamic-rounding/issues/1297) and [#1298](https://github.com/ArieFisher/dynamic-rounding/issues/1298) recommend, before this sprint started. Both can close.
