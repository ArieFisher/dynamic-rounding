---
plan_version: 1
---

# Sprint: wrong and half-restored numbers

## Intent

On 2026-12-30 the repository holds 44 open issues. This sprint fixes 7 of them: the ones where a user reads a wrong number, or a table that is half simplified or half restored, with no sign of it.

Once this sprint ends:

1. "order_1 234 567" stays as written on every platform. Today it becomes "order_1 250 550".
2. With the currency switch off, "$(12)-18" keeps both ends.
3. A CSV number in quotes rounds whole when a space comes after the closing quote.
4. A backtick inside a link's target no longer makes the plugin round a number inside code, or leave a whole reply as written.
5. A table that is off shows no rounded number, even when the page reset a cell's class.
6. When a stacked table ends, every part of it stays on or turns off together.
7. A cell merged down more than 1,000 rows holds its column to its last row.

## The issues

| Issue | Task |
| --- | --- |
| [#1310](https://github.com/ArieFisher/dynamic-rounding/issues/1310) space-grouped number after a mark, [#1368](https://github.com/ArieFisher/dynamic-rounding/issues/1368) hyphen range after a bracketed amount | `numbers-in-text` |
| [#1307](https://github.com/ArieFisher/dynamic-rounding/issues/1307) space after a quoted CSV number | `csv-space-after-quote` |
| [#1375](https://github.com/ArieFisher/dynamic-rounding/issues/1375) backtick inside a link's target | `backtick-in-link-target` |
| [#1315](https://github.com/ArieFisher/dynamic-rounding/issues/1315) reset class, [#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231) stacked table that ends | `restore-and-stack-end` |
| [#1246](https://github.com/ArieFisher/dynamic-rounding/issues/1246) cell merged down more than 1,000 rows | `tall-merged-cell` |

Every other open issue stays open. The product defects among them leave the original number in place, raise a visible error, or need rarer input. The six rated medium each change a protected path, so a person makes them.

## Decisions

Each decision is recommended. Merging this plan approves them all. The first five differ from what an issue asks for, or name a cost it does not. Each came from trying a prototype on inputs the issues do not list.

- **[#1310](https://github.com/ArieFisher/dynamic-rounding/issues/1310) also covers a dot and a comma before the number.** "v.1 234 567" becomes "v.1 250 550" today, for the same reason.
- **[#1310](https://github.com/ArieFisher/dynamic-rounding/issues/1310): a number of two groups still rounds its second group.** "order_12 345" still becomes "order_12 350". The issue asks for every later group to stay. After a letter, two groups already read as a label and a number, as in "Q3 234 units", and one rule should cover both.
- **[#1368](https://github.com/ArieFisher/dynamic-rounding/issues/1368): a hyphen right after a bracketed currency label joins it to the number.** With the currency switch off, "Total (USD)-18.5" stays as written. An en dash there already does so. With the switch on, a number that shares a currency sign this way also takes currency padding: "$(1.24)-1.86" at an offset of -1 becomes "$(1.20)-1.90", not "$(1.20)-1.9".
- **[#1315](https://github.com/ArieFisher/dynamic-rounding/issues/1315): every restore finds cells by their stored originals, not by the marker class.** The issue recommends the narrower choice, a shape change alone. On `main`, a page that resets a cell's class and changes nothing else also leaves the rounded number after the table turns off. The cost: a press that turns off a table of 9,900 cells took 124 ms, against 115 ms on `main`.
- **[#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231): each inner table below the top one starts with the First row switch on.** The issue asks for the stacked table's settings unchanged. The first row of each inner table would then return to its original number, because each inner table leaves out its own first row. The sidebar shows the First row switch on for those tables.
- **[#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231): a press or a sidebar apply that ends a stacked table sets one on/off value for every part.** Without this rule, a press meant to turn the table off would leave its inner tables on. An apply's other values reach the active table alone.
- **[#1307](https://github.com/ArieFisher/dynamic-rounding/issues/1307): spaces alone, and CSV alone,** as before an opening quote. A tab or a word after the closing quote still makes the quotes plain characters. The TSV difference is forced: the step that keeps TSV columns aligned counts from the start of a field's text.
- **[#1375](https://github.com/ArieFisher/dynamic-rounding/issues/1375) and [#1246](https://github.com/ArieFisher/dynamic-rounding/issues/1246):** the recommended option of each issue stands.

## Design

### Numbers in text

One pattern already matches a number of three or more groups right after a letter and rounds none of it. That pattern takes the underscore, "@", dot, and comma beside the letter.

The percent sign test adds a number's own leading hyphen to the text before it, when no whitespace stands before the hyphen. The step moves to the function that both sign tests read. "$5 -18" still holds the 5 alone.

### Backticks

The plugin pairs the backticks of a whole cell first and finds the links second. The two readings disagree after a link whose target holds a backtick. The fix pairs a run of backticks when the walk over the cell reaches it. The starts of the runs, listed by length, keep the walk linear.

Under CommonMark 0.31.2, a link whose closing bracket comes before the backtick binds first, so its target keeps the backtick. In scope: inline links and images. Out of scope: any change to how the plugin finds a target, a reference link, or a code span that opens before a link.

### Restore

The restore looks up each element of the table in the registry entry and restores each one with a record. The shape check then needs no second walk to drop records.

### A stacked table that ends

The shape check returns the inner tables it registered, beside the outer table. Each handler that acts on a press or an apply writes the on/off value to all of them. An inner table that opens the stack keeps the First row switch as it was, because its first row was the stack's first row. The code that finds that inner table belongs with table detection: an existing assertion fails when the controller names a grid or table role selector.

Each inner table's write sends one settings notice, and an open sidebar redraws once for each. The count of inner tables bounds the redraws.

### Side by side, with no chain

No task needs another task's code, and no two tasks change the same source file. `numbers-in-text` and `csv-space-after-quote` each rebuild the plugin library, in different parts. A conflict session covers a collision there, in the vocabulary, or in `docs/code-reasons.md`.

[#1310](https://github.com/ArieFisher/dynamic-rounding/issues/1310) and [#1368](https://github.com/ArieFisher/dynamic-rounding/issues/1368) share a source file, and [#1315](https://github.com/ArieFisher/dynamic-rounding/issues/1315) and [#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231) share a function, so each pair is one task.

No task file holds an agent, so the sprint controller assigns one to each task.

## Acceptance tests for every task

Each task file points here. The items are those under "Acceptance tests for every task" in `docs/sprint-plans/1305-silent-wrong-numbers/sprint.md`.

Sections 6, 20, 50, and 57 of the manual test page pass the test page check on `main`. Section 22, on merged cells, fails it, so no task here changes that section.

## Simplicity

Measured on a prototype of all 7 fixes on `main` at d85a818, run through the suites and headless Chromium, and then discarded.

1. **Altitude.** Each fix sits in the rule that causes the defect. The restore changes at its one path, so it covers a class reset with a shape change and without one.
2. **Size.** The product sources shrink by 6 lines, 54 added and 60 removed, before new comments, tests, and generated files:
   - `numbers-in-text`: 5 lines fewer.
   - `csv-space-after-quote`: 5 lines more, for one helper that reads the spaces on either side of the quotes.
   - `backtick-in-link-target`: 13 lines fewer.
   - `restore-and-stack-end`: 7 lines more, for the inner tables' settings.
   - `tall-merged-cell`: no change.
3. **Reuse and duplicates.** `numbers-in-text` reuses the pattern for a number after a letter, and merges the hyphen step of the two sign tests. `csv-space-after-quote` reads both runs of spaces through one helper.
4. **Removals.** The walk that drops records after a shape change comes out, and so does the plugin's first reading of a cell's backticks.
5. **Orphans.** The prototype leaves none. Each task checks again.
6. **Efficiency and bounds.** Times are from one run each on one machine.
   - The restore walks every element of the table, with one lookup each. The pass that simplifies the table already reads every cell.
   - A cell of 65,000 characters with 5,000 links and 10,000 code spans took 141 ms, against 205 ms on `main`.
   - A CSV text with two runs of 50,000 spaces after a closing quote took 4 ms.
   - A run of 20,000 space-separated groups after an underscore took under 1 ms.
   - The row limit of 65,534 is the HTML limit. The count of rows a merged cell holds is one number for each column, so a larger limit adds no work.
7. **Vocabulary.** The tasks touch "currency padding", "field", "grid column", "inner table", "marker class", "markup range", "merged cell", "originals", "restore", "shape change", "stacked table", and "table settings". None needs a new row.
8. **Current behavior.** Each defect reproduces on `main` at d85a818:
   - [#1310](https://github.com/ArieFisher/dynamic-rounding/issues/1310): "order_1 234 567" and "@1 234 567" lose their later groups in the Sheets library, the plugin, and the extension. The issue's third case, "DT1 234 567", already stays as written.
   - [#1368](https://github.com/ArieFisher/dynamic-rounding/issues/1368): the test holds 12 and not 18 in "$(12)-18" and "($12)-18".
   - [#1307](https://github.com/ArieFisher/dynamic-rounding/issues/1307): `B,"5,236,111" ,6` becomes `B,"5,250,100" ,6` in the plugin. On a page, `"7,654,321" ` becomes `"7,650,325" `.
   - [#1375](https://github.com/ArieFisher/dynamic-rounding/issues/1375): the first cell in the issue rounds the number in its code span, and the second makes the adapter throw.
   - [#1315](https://github.com/ArieFisher/dynamic-rounding/issues/1315): in headless Chromium, 98,765 shows as 100,000 in a table that is off, on a native table and on a grid.
   - [#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231): in headless Chromium, a "Total" row leaves the outer table on and the inner tables off.
   - [#1246](https://github.com/ArieFisher/dynamic-rounding/issues/1246): in headless Chromium, with a first cell merged down 1,200 rows, the second column rounds in row 1,000 and not in rows 1,001 to 1,200.
   - With the prototype, all 7 give the result under "Intent". The Sheets, doc example, and plugin suites pass. Three assertions of the extension suite fail. Two use a test stand-in for a grid that answers a query for the marker class alone. The third is the role selector assertion under "A stacked table that ends". The prototype also taught two other stand-ins to answer a query for every element.

## Dependency graph

```mermaid
flowchart TD
  t_backtick_in_link_target["backtick-in-link-target"]
  t_csv_space_after_quote["csv-space-after-quote"]
  t_numbers_in_text["numbers-in-text"]
  t_restore_and_stack_end["restore-and-stack-end"]
  t_tall_merged_cell["tall-merged-cell"]
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 5 of 5 tasks done
> - 24m elapsed
> - 5 tries · 1h 0m agent time

```mermaid
flowchart TD
  t_backtick_in_link_target["backtick-in-link-target<br/>merged · #1393"]
  t_csv_space_after_quote["csv-space-after-quote<br/>merged · #1398"]
  t_numbers_in_text["numbers-in-text<br/>merged · #1395"]
  t_restore_and_stack_end["restore-and-stack-end<br/>merged · #1399"]
  t_tall_merged_cell["tall-merged-cell<br/>merged · #1397"]
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_backtick_in_link_target,t_csv_space_after_quote,t_numbers_in_text,t_restore_and_stack_end,t_tall_merged_cell done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [backtick-in-link-target](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1390-wrong-and-half-restored-numbers/tasks/backtick-in-link-target.md) | merged · #1393 | 1 | 6m | Claude Code |
| [csv-space-after-quote](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1390-wrong-and-half-restored-numbers/tasks/csv-space-after-quote.md) | merged · #1398 | 1 | 11m | opencode |
| [numbers-in-text](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1390-wrong-and-half-restored-numbers/tasks/numbers-in-text.md) | merged · #1395 | 1 | 10m | Claude Code |
| [restore-and-stack-end](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1390-wrong-and-half-restored-numbers/tasks/restore-and-stack-end.md) | merged · #1399 | 1 | 22m | opencode |
| [tall-merged-cell](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1390-wrong-and-half-restored-numbers/tasks/tall-merged-cell.md) | merged · #1397 | 1 | 9m | Claude Code |
| **Total** | 5 done | 5 | 1h 0m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

### Manual tests

- [ ] On section 57 of `docs/test-pages/test-tables-1.html`, press the table pillbox, press "Reset the Returns cells' marker class", and press the table pillbox again: every cell shows every digit, with 98,765, 87,654, and 65,432 in the Returns column. (#1399)
- [ ] On section 50, press the table pillbox on each outer table and press its "Add a total row" button: every inner table that holds numbers gets its own table pillbox showing on, and every series row and film row keeps the listed simplified values, each series' first row below the header included. (#1399)
- [ ] On section 57, take the Returns column out and put it back, reset its marker class, and turn the table off: every cell shows every digit. (#1399)
- [ ] Section 20 of the manual test page: the AMZN row keeps the spaces after its quoted price and market value, and its values show as the section comment lists. (#1398)

## Session lines

- [run backtick-in-link-target v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52858294766), published: Sprint session in run mode: 21 turns, 4m, on `claude-opus-5-6` at medium effort.
- [run csv-space-after-quote v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52858296859), published: Sprint session in run mode: 99 turns, 10m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run numbers-in-text v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52858299128), published: Sprint session in run mode: 55 turns, 8m, on `claude-opus-5-6` at medium effort.
- [run restore-and-stack-end v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52858301792), published: Sprint session in run mode: 123 turns, 20m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run tall-merged-cell v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52858410079), published: Sprint session in run mode: 47 turns, 8m, on `claude-opus-5-6` at medium effort.

## Sprint skill retro

Read from the sprint dashboard, the run records, each session's output folder, and the commits on `main`. Every task merged on its first try, with no retry, conflict session, replan, or halt, so no change would have saved a try or a halt. The first change below would have shortened this sprint. The others protect later sprints, or save work the records do not measure.

The 1 hour of agent time split into 53 minutes inside the sessions and 8 minutes of workflow steps around them (sums from the run records and session statistics). The sessions reported a cost of $11.30 in total.

1. **Plan for the longest task when a sprint runs side by side.** One task set the length of the whole sprint.
   - **The wait:** The other four tasks had merged by 23:17:43 UTC. `restore-and-stack-end` ended its session at 23:25:15 and merged at 23:26:49, 9 minutes after them.
   - **Its size:** The plan joined two issues in this task, because they share a function. It added 350 lines, twice as many as the next largest task, and took 123 turns.
   - **Its agent:** The task file holds no agent, so the alternation by task id gave the longest task to opencode. The two opencode sessions took 10 and 20 minutes and cost $0.11 and $0.27. The three Claude Code sessions took 4 to 8 minutes and cost $2.21 to $4.86, on other tasks.
   - **Estimate:** Two tasks in its place, or Claude Code on it, would have ended the sprint at most 6 to 8 minutes sooner. Two tasks could also have conflicted in the shared function.
   - **Related:** [#1239](https://github.com/ArieFisher/dynamic-rounding/issues/1239) asks the planner to raise the choice of agent for a sprint of one chain. This sprint had no chain, so that rule would not have applied.

2. **Chain two tasks only where they are expected to edit the same lines.** The sprint-plan skill chains every two tasks that edit the same files, and exempts refactor passes alone. This plan ran five fixes side by side instead, and no conflict followed.
   - **The shared files:** Four tasks changed the vocabulary. Three changed the manual test page, three the plugin suite, and three the extension suite's helpers. Two changed both generated libraries.
   - **A shared source:** `tall-merged-cell` and `restore-and-stack-end` both changed the table adapters, although the plan states that no two tasks change the same source file. The edits were in different functions.
   - **The cost of the rule as written:** These files link all five tasks, so the rule asks for one chain. The five runs add up to 1 hour, against the 24 minutes the sprint took.
   - **Earlier evidence:** The log of sprint 1305-silent-wrong-numbers made the same proposal, from six fixes that merged with no conflict in a replay. The skill's rule has not changed since.

3. **Keep a plan's prototype for the sessions that repeat its work.** [#1353](https://github.com/ArieFisher/dynamic-rounding/issues/1353) holds this change, and this sprint adds a case. The planner built all 7 fixes, ran the suites and headless Chromium on them, and discarded the result. Five sessions then wrote the same fixes again. #1353 covers a mechanical change across several tasks, and these fixes were not mechanical. The records do not show how much of the 53 minutes the prototype would have saved.

4. **State again when a pull request lists a manual test.** The sprint-session skill has a session list a manual test only where the contributor guide's section on the manual test page calls for one. [#1182](https://github.com/ArieFisher/dynamic-rounding/pull/1182) removed that condition from the section, so the skill points to a rule that no longer exists.
   - **The result:** The two opencode sessions left a person four manual tests, on sections 20, 50, and 57. The three Claude Code sessions listed none.
   - **What the test page check leaves out:** It passed on all three sections. It does not press a section's own buttons, and it ignores the spaces around a field, so it covers these four tests in part.
   - **What a session can do:** `tall-merged-cell` checked its own table in headless Chromium. A session can press a section's buttons the same way.
   - **The saving:** A person's time, and no agent time.

The queue of finished pull requests in [#1381](https://github.com/ArieFisher/dynamic-rounding/issues/1381) did not set the length of this sprint. The three pull requests in it merged 1 to 3 minutes after their sessions ended, while `restore-and-stack-end` still ran.
