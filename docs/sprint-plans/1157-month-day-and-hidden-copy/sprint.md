---
plan_version: 1
---

# Sprint: month-day and hidden-copy

## Intent

Two captures in the inbox, from 2026-12-08, show defects that still reproduce on `main`:

- On claude.ai, a month name beside a day number with no year ("Nov 29", "Oct 26") reads as a number, so it rounds: "Nov 29" shows "Nov 30" and "Oct 26" shows "Oct 25".
- On shop.app, a grid cell that holds its price twice, once in a text piece the browser does not show and once in a text piece it shows, keeps the price as written on screen while its neighbor "$109.00" rounds. On a native table of the same shape, the extension writes the rounded price into the hidden text piece, so the screen shows the original while the cell carries the marker class and the hover text of a simplified cell.

The product manager also asked on 2026-12-18 for a pass of the refactor skill over seven files. Once this sprint ends:

1. Each of these files has had a `full`-mode pass of the refactor skill, and every Group A cleanup the pass made has merged: `chrome-extension/core/dates.js`, `chrome-extension/core/table.js`, `chrome-extension/core/write-back.js`, `chrome-extension/core/numbers-in-text.js`, `chrome-extension/core/identifiers.js`, `chrome-extension/core/reader.js`, and `chrome-extension/content.js`.
2. A patch lands only in a text piece the browser shows, on both table kinds.
3. A month-day stays as written on the extension, Sheets, and the plugin.

## Out of this sprint

- The shop.app total, "$130.93", drawn one character per element, an odometer animation. It is a split value, so it stays as written; the product manager kept that rule on 2026-12-18.
- The other captures of the same inbox check. "8-Dec-2026 9:00:00 AM" shows "2026 9:00:00 AM" on `main`, and a menu submit from mail.google.com holds no remarks and no defect the capture shows.
- Every Group B finding of the refactor passes, as "Decisions" states.
- A month-day written with a punctuation mark ("Dec-8", "8-Dec"). Each stays as written on `main` already.

## Decisions

The product manager's choices on 2026-12-18:

- **A month-day never rounds.** A month name beside a day number with no year is a masked range: "Nov 29", "29 Nov", "November 29", and "Nov 29th" stay as written at every granularity and under every switch, and the cell's other numbers round ("Due Nov 29, 12,345 units" becomes "Due Nov 29, 10,000 units"). Rejected: read it as a date, which would show "Nov" at month granularity.
- **A split value stays as written,** the odometer total included.
- **A refactor pass over seven files,** in the order "Intent" lists them.

Recommended, and approved by merging this plan:

- **One refactor task per file, each depending on the one before it,** as in the sprint `extension-refactor-pass`. Every pass edits the vocabulary, the design document, and, for a file in the core folder, both generated libraries, so parallel passes would conflict.
- **The refactor passes run before both fixes.** `month-day` changes `dates.js` and the ladder, and `hidden-copy` can change `content.js`. "Test a plan for simplicity" in `AGENTS.md` puts a behavior-preserving cleanup ahead of the change that passes through it, so the existing suite proves the cleanup.
- **Group B findings are discarded,** as in the sprint `extension-refactor-pass`: no issue and no text in the pull request. A later pass can find each one again. A defect on `main` that a pass finds is no Group B finding; it becomes a follow-up issue under bucket 3 of "Review findings" in `AGENTS.md`.
- **`hidden-copy` runs before `month-day`.** Both add a section to the manual test page and write to the vocabulary. `hidden-copy` holds the less certain change, in how a cell's text maps to its text pieces.

## How a refactor task runs the refactor skill

A sprint session in `run` mode runs the Orchestrator agent section of `.agents/skills/refactor/SKILL.md` in `full` mode, on the one file its task names, with these changes, because the session holds no GitHub credential and no reader of its chat:

- **Step 1:** Note the start time. Work on the task branch the workflow checked out; create no other branch.
- **Steps 2 to 4:** As written, for the one file. The review subagent and the check subagent are the independent reviewer pass that `run` mode requires, so the session runs no second one.
- **Step 5:** No chat reply. Each judgement call the action subagent wrote goes into `pull-request.md`, one line each, under `## Judgement calls`. The Group B lines and counts go nowhere.
- **Step 6:** As written: delete the findings files.
- **Step 7:** No push. Write `pull-request.md` as the sprint-session skill states, with the cost report under `## Cost` in a `text` code block.
- **Steps 8 and 9:** None.
- **A defect on `main`:** one `follow-up-<n>.md` per issue, as the sprint-session skill states.
- **No Group A cleanup:** When the pass finds none in the file, or reverts every one, the session makes no commit and writes `no-change.md` stating that the file needed no cleanup.

## Acceptance tests for every refactor task

Each refactor task file points here. Each holds for the task's branch head, and the check scripts hold at each commit:

- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass.
- `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- Each commit message on the branch starts with `refactor:`, or `docs:` for a documentation-only fix under bucket 1 of "Review findings" in `AGENTS.md`.
- No file under `docs/private/` is committed, and no findings file of the run is left in `docs/private/` when the session ends.
- `pull-request.md` holds `## Tested`, `## Manual tests`, `## Cost`, and the line `Review: approved`, and no Group B finding.

## Design

### hidden-copy: map the rendered text onto the text pieces the browser shows

The extension classifies a cell on its rendered text, then maps each position of that text to a position in the flat text, the join of every text piece, to place each patch. The map tolerates whitespace differences alone. When a cell also holds a text piece the browser does not show, the map fails, and a second map looks for the one text piece that holds the value; a cell holding the same value twice has two such pieces, so that map fails too. With no map, the placement step reads each position of the rendered text as the same position in the flat text. In the shop.app shape that position sits in the hidden copy, which comes first, so the patch lands there, or lands nowhere.

The root cause is that the map reads every text piece, shown or not. The fix builds the map from the text pieces the browser shows, so a hidden piece holds no position of the rendered text and takes no patch. Both table kinds build their cells through the one cell object, so one change reaches both. The session reads Chrome's documentation for the visibility read it uses before it states how that read behaves.

Rejected: a special case for an element marked `aria-hidden`. The attribute hides an element from screen readers, not from the screen, and in the shop.app capture the copy the browser shows can be the one marked.

### month-day: a masked range from the date reader

The date reader reads a month name only in a date that holds a year, so "Nov 29" reaches the number reader as the number 29 inside text. The date reader already reports one kind of masked range, a year with an era marker, which the ladder adds to the cell's list of masked ranges. The fix adds a second read beside it: a month name and a day number, in either order, separated by whitespace, with no year, using the month name and day patterns the date shapes already hold. A number inside a masked range keeps its digits, so the day stays and the cell's other numbers round. A month-day that is part of a full date ("Nov 29, 2026") stays a date. The core is shared, so Sheets and the plugin take the rule at the same merge.

Rejected: read a month-day as a date. The product manager chose that a month-day never rounds, so a date shape for it would add a granularity rule that no setting uses.

## Simplicity

Line counts are estimates from reading the code at `acd9ea7`, not from a prototype.

1. **Altitude.** `hidden-copy` changes the one map from rendered text to text pieces, the point where the hidden piece enters, not the patch writer or either adapter. `month-day` changes what the date reader reports, the layer that reads month names, not the rounding of numbers.
2. **Size.** The refactor passes shrink or keep each file's size; the refactor skill rejects a cleanup that does not. `hidden-copy` adds an estimated 10 to 20 code lines to the cell layer. `month-day` adds an estimated 10 code lines to the date reader and 1 to the ladder's list of masked ranges. Each fix adds tests and one section of the manual test page.
3. **Reuse and duplicates.** `hidden-copy` reuses the existing whitespace-tolerant map and the text piece walk, given the shown pieces alone. `month-day` reuses the month name and day patterns of the date shapes and the masked range path of the era-year read. The refactor passes run first, so each fix passes through code the suite has already proved after cleanup.
4. **Removals.** If the map from the shown pieces covers every case the second map serves (a hidden sort key ahead of the value), `hidden-copy` removes the second map; its tests decide.
5. **Orphans.** Any function the map change leaves with no caller goes in `hidden-copy`.
6. **Efficiency and bounds.** `hidden-copy` adds one visibility read per text piece, only for a cell whose whitespace-tolerant map fails, so a cell of plain text pays nothing. The reads happen while the pass classifies, before its first write, so the browser lays out the page once for them; the count is in step with the text piece walk the cell layer already makes, so it needs no new cap. `month-day` adds one regular expression scan per cell, in time in step with the cell's length.
7. **Vocabulary.** `month-day` adds a row for "month-day" and adds it to the kinds the masked range row lists. `hidden-copy` uses "rendered text", "text piece", "flat text", "patch", and "placement step"; the rendered text row's rule gains that a patch lands only in a text piece the browser shows.
8. **Current behavior.** Run on `main` at `acd9ea7`:
   - Through the plugin library under the shipped defaults, and again with dates at month: "Nov 29" returns "Nov 30", "29 Nov" returns "30 Nov", "Nov 29th" returns "Nov 30th", "November 29" returns "November 30", and "Due Nov 29, 12,345 units" returns "Due Nov 30, 10,000 units". "Dec-8", "8-Dec", and "May 5" return unchanged.
   - Through the Sheets library, `ROUND_DYNAMIC` returns the same results for "Nov 29", "29 Nov", "Nov 29th", "November 29", and "Due Nov 29, 12,345 units".
   - Through the extension in headless Chromium, a native table holding "Nov 29" and "Oct 26" shows "Nov 30" and "Oct 25" after a press on its table pillbox.
   - On a grid shaped like the shop.app capture, after a press, "$109.00" rounds and "$21.93", whose `display: none` copy comes before its shown copy, shows unchanged. On a native table of the same cell, the hidden piece holds the rounded value, the shown piece holds "$21.93", and the cell carries the marker class and the hover text "Original: $21.93". A cell whose hidden copy comes after its shown copy rounds on both kinds.
   - "8-Dec-2026 9:00:00 AM" in a native table shows "2026 9:00:00 AM" after a press.

## Dependency graph

```mermaid
flowchart TD
  t_hidden_copy["hidden-copy"]
  t_month_day["month-day"]
  t_refactor_content["refactor-content"]
  t_refactor_dates["refactor-dates"]
  t_refactor_identifiers["refactor-identifiers"]
  t_refactor_numbers_in_text["refactor-numbers-in-text"]
  t_refactor_reader["refactor-reader"]
  t_refactor_table["refactor-table"]
  t_refactor_write_back["refactor-write-back"]
  t_refactor_content --> t_hidden_copy
  t_hidden_copy --> t_month_day
  t_refactor_reader --> t_refactor_content
  t_refactor_numbers_in_text --> t_refactor_identifiers
  t_refactor_write_back --> t_refactor_numbers_in_text
  t_refactor_identifiers --> t_refactor_reader
  t_refactor_dates --> t_refactor_table
  t_refactor_table --> t_refactor_write_back
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 9 of 9 tasks done
> - 3h 44m elapsed
> - 9 tries · 3h 22m agent time

```mermaid
flowchart TD
  t_hidden_copy["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/hidden-copy.md'>hidden-copy</a><br/>merged · #1166"]
  t_month_day["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/month-day.md'>month-day</a><br/>merged · #1167"]
  t_refactor_content["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/refactor-content.md'>refactor-content</a><br/>merged · #1165"]
  t_refactor_dates["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/refactor-dates.md'>refactor-dates</a><br/>merged · #1159"]
  t_refactor_identifiers["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/refactor-identifiers.md'>refactor-identifiers</a><br/>merged · #1163"]
  t_refactor_numbers_in_text["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/refactor-numbers-in-text.md'>refactor-numbers-in-text</a><br/>merged · #1162"]
  t_refactor_reader["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/refactor-reader.md'>refactor-reader</a><br/>merged · #1164"]
  t_refactor_table["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/refactor-table.md'>refactor-table</a><br/>merged · #1160"]
  t_refactor_write_back["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1157-month-day-and-hidden-copy/tasks/refactor-write-back.md'>refactor-write-back</a><br/>merged · #1161"]
  t_refactor_content --> t_hidden_copy
  t_hidden_copy --> t_month_day
  t_refactor_reader --> t_refactor_content
  t_refactor_numbers_in_text --> t_refactor_identifiers
  t_refactor_write_back --> t_refactor_numbers_in_text
  t_refactor_identifiers --> t_refactor_reader
  t_refactor_dates --> t_refactor_table
  t_refactor_table --> t_refactor_write_back
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_hidden_copy,t_month_day,t_refactor_content,t_refactor_dates,t_refactor_identifiers,t_refactor_numbers_in_text,t_refactor_reader,t_refactor_table,t_refactor_write_back done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| refactor-dates | merged · #1159 | 1 | 1h 3m | opencode |
| refactor-table | merged · #1160 | 1 | 20m | opencode |
| refactor-write-back | merged · #1161 | 1 | 8m | Claude Code |
| refactor-numbers-in-text | merged · #1162 | 1 | 44m | opencode |
| refactor-identifiers | merged · #1163 | 1 | 5m | Claude Code |
| refactor-reader | merged · #1164 | 1 | 7m | Claude Code |
| refactor-content | merged · #1165 | 1 | 8m | Claude Code |
| hidden-copy | merged · #1166 | 1 | 18m | Claude Code |
| month-day | merged · #1167 | 1 | 25m | opencode |
| **Total** | 9 done | 9 | 3h 22m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

### Manual tests

- [ ] Run the plugin test prompt in the plugin README in Claude Code; the Due column stays as written. (#1167)

## Session lines

- [run refactor-dates v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50397700436), published: Sprint session in run mode: 58 turns, 56m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run refactor-table v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50408352406), published: Sprint session in run mode: 38 turns, 19m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run refactor-write-back v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50411442986), published: Sprint session in run mode: 30 turns, 6m, on `claude-opus-5-5` at medium effort.
- [run refactor-numbers-in-text v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50412681894), published: Sprint session in run mode: 59 turns, 42m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run refactor-identifiers v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50418468923), published: Sprint session in run mode: 22 turns, 4m, on `claude-opus-5-5` at medium effort.
- [run refactor-reader v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50419342046), published: Sprint session in run mode: 42 turns, 6m, on `claude-opus-5-5` at medium effort.
- [run refactor-content v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50420436872), published: Sprint session in run mode: 31 turns, 7m, on `claude-opus-5-5` at medium effort.
- [run hidden-copy v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50421633567), published: Sprint session in run mode: 82 turns, 17m, on `claude-haiku-5-5`, `claude-opus-5-5` at medium effort.
- [run month-day v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50424527377), published: Sprint session in run mode: 72 turns, 24m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.

## Improvements

Read from the sprint dashboard, the run records, and each session's output folder. The sprint ran 9 tasks in 9 tries, with no replan, no halt, and no plan-change issue, so neither improvement would have saved a try or a halt. Each improvement is also a follow-up issue; the retrospective pull request's `Follow-ups:` line links them. Ordered by the agent time each would have saved.

1. **Let the plan set the agent of a task on a single chain.** The dependency graph was one chain of 9 tasks, so the sprint's elapsed time was the sum of its sessions. The sprint controller assigns agents in turn by task id, which put 4 tasks on opencode and 5 on Claude Code. The 4 opencode sessions hold 2 hours 32 minutes of the sprint's 3 hours 22 minutes of agent time. On the seven refactor tasks, which share one procedure, the 3 opencode sessions took 63, 20, and 44 minutes, and the 4 Claude Code sessions took 8, 5, 7, and 8 minutes (read from the run records). Per turn, the opencode sessions took 20 to 59 seconds and the Claude Code sessions 9 to 14 seconds (computed from each session's statistics). Estimate: the three opencode refactor sessions at the Claude Code mean would have taken about 21 minutes, about 1 hour 45 minutes less. The session statistics report the opposite trade in money: about $0.37 for the three opencode refactor sessions and about $4.80 for each Claude Code refactor session. The change: a key in a task file, or a rule for a single chain, that sets the agent for a task, so the product manager chooses time or cost per sprint. A sprint that leaves the key unset keeps the assignment in turn, and the comparison between agents it gives.
2. **Hold the sprint form of a refactor pass in the refactor skill, once.** Each refactor sprint plan writes its own copy of how a sprint session runs the refactor skill: "How a task runs the refactor skill" in `extension-refactor-pass` and "How a refactor task runs the refactor skill" in this sprint. The two copies have drifted: the earlier one has a session whose pass finds no cleanup write `plan-change.md`, which starts a replan session for each such file, and this one writes `no-change.md`. Neither copy states whether the cleanup review runs. Two of the seven refactor sessions skipped it: `refactor-identifiers` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50418468923)) stated that the refactor skill's review subagent and check subagent replace it, and `refactor-content` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50420436872)) holds no row for the five cleanup review subagents in its cost report, where `refactor-reader` lists them as "other". In each of the five sessions that ran it, the cleanup review returned at least one cleanup the session made, six in `refactor-dates` (read from each session's summary). The change: one section of the refactor skill states the sprint form, the cleanup review included, and a sprint plan points to it. The saving in agent time is a guess: it prevents the replan session per file that a copy of the earlier text would start.
