---
plan_version: 1
---

# Sprint: TanStack tables

## Intent

TanStack Table is a code library that sorts, filters, and pages a table's data. It supplies no HTML. The page's developer writes the HTML, as a native table or as a group of `<div>` elements. The extension already finds most of these tables, but it misses some of them and turns others off while the user works.

TanStack publishes 63 React demos. On `main`, the extension finds a table at page load on 60 of them. Of the 37 demos whose table the test sorted, pinned, or grouped, the table stayed on in 12. Of the 7 demos whose table scrolls sideways, the table stayed on in 4.

Once this sprint ends:

1. A table stays on, and keeps its range expression, when the user sorts it and the header shows the sort direction as text.
2. A table stays on when the page changes its columns: a sideways scroll, a pinned column, a grouped column, or a hidden column.
3. A table that the page updates without a pause registers.
4. The extension reads the text of a cell before the browser draws the cell.
5. A right-click finds a table built from `<div>` elements that set a flex or grid layout on their rows alone.

No task names TanStack in the code. Each task changes a general rule, so tables built any other way gain the same behavior.

## Out of this sprint

- **Identifiers after a checkbox column.** The first-column exclusion counts position alone, so row numbers in the second column still round. The product manager rejected a rule that reads a column's content.
- **Fast price feeds.** The re-apply observer runs one pass per longest wait while a table never stops changing, so a page that rewrites its cells faster shows originals between passes. The table registers after this sprint; its cells can still show originals.
- **Wide tables.** The table pillbox hides while the table's top-right corner sits outside a page area. That holds for every wide table on `main`.
- **A press while a server-drawn page is still starting.** React can then replace the table with a new one. The new table registers fresh and shows the original. The same happens on `main`.
- **A column change that leaves nothing to simplify.** When the new columns hold no value the extension can round, the table leaves the registry, as on `main`, and its table settings are lost.

## Decisions

The product manager's choices on 2026-12-21 and 2026-12-22:

- **A table stays on when its columns change.** The cost is that a new query result in the same table starts simplified.
- **The table keeps every table setting but the range expression.** A range expression holds rows and columns by position, so it fits only the columns it was written for.
- **The first-column exclusion takes no special case for a checkbox column.**

Recommended, and approved by merging this plan:

- **Header texts match on their letters and digits alone.** A header that changes only its symbols, such as "Price ($)" to "Price (€)", is then the same header, so the table keeps its range expression.
- **The max magnitude is computed again after a column change.** The new columns can hold larger values. The cost is that the same value can round differently after a sideways scroll.
- **A press on a table that is on, right after its columns change, turns it off.** On `main`, that press registers a new table and turns it on, because the column change alone had turned it off.

## Design

### Header texts: letters and digits

The shape fingerprint holds the header row's cell texts and compares them character by character. A header that gains a sort mark, a symbol such as 🔽 or ▲ that shows the sort direction, therefore reads as a new header, and the table registers fresh. Of the 32 demos the test sorted, all 20 that turned off show the sort direction as text, and all 12 that stayed on show it as an icon.

The comparison reads each header text with everything but letters and digits left out. The recorded fingerprint keeps the full text. Rejected: a list of sort marks, because pages use many symbols and a list would miss the next one. Rejected: dropping header texts from the fingerprint, because a table whose columns change while their count stays the same would then keep a range expression written for other columns.

### Column changes: the settings carry over

On a shape change, the controller restores the originals, discards the registry entry, and registers the table fresh with the shipped defaults. The reason in the design document is the range expression, which is one of the table settings. The other settings do not depend on the columns.

The controller therefore keeps the table settings across the fresh registration, clears the range expression, and writes them through its one write of a table's settings. The write follows the activation, as every other write does. A table with no settings of its own still gets its lens from the lens choice. Every table kind takes the rule.

Rejected: keep the registry entry and update its fingerprint. The entry holds originals and a frozen max magnitude for cells the page may have replaced, and the restore before the discard is what keeps the extension's text out of the new originals. Rejected: keep the range expression when the column count stays the same, because the columns can still be different ones.

### The settle wait ends at the longest wait

Each page change cancels the settle wait's timer and starts a new one. Past the longest wait the new timer is due at once, but the next change cancels it before it runs, so on a page that never pauses no timer ever runs. The vocabulary already states the intended rule: one run per longest wait while the page never stops changing.

Past the longest wait, a change leaves the timer in place. The pending table's re-test and the re-apply observer share the settle wait, so both take the fix. Rejected: a second timer for the longest wait, which adds state that the burst's start already holds.

### Cells the browser has not drawn

A page's styles can delay the drawing of elements that are off screen (`content-visibility: auto`). The browser then gives such a cell an empty rendered text. A table whose cells are all undrawn at the load-time scan fails the data test, and drawing them later changes nothing in the page, so no re-test runs. On a table that did register, the undrawn rows stay as written.

The rendered text of such a cell becomes all of the cell's text, which is the rule the vocabulary already holds for a cell the browser does not lay out. [MDN's page on `checkVisibility`](https://developer.mozilla.org/en-US/docs/Web/API/Element/checkVisibility) documents the browser call that distinguishes an undrawn cell from a hidden one. A cell the page hides with `content-visibility: hidden` keeps its current reading.

Rejected: one more re-test after the page draws. A prototype of the re-test found the table on every load, but 122 of 200 rows stayed as written.

### The geometry probe reads the rows' layout

The geometry probe requires a grid or flex layout on the container. The `<div>` tables of the column sizing and column resizing demos set flex on each row and leave the container in the default block layout, so the probe rejects them.

The probe passes when the container, or else every sampled row, has one of the listed layouts. Its other conditions stay, and an unmarked grid still registers on a right-click alone. Rejected: dropping the layout condition, because a list of paragraphs with matching child counts would then reach the data test.

## Order

The product manager set the order: the sort fix first, because it affects the most demos. The tasks run in a chain because each one adds a section to the manual test page and four of the five edit the vocabulary. `sort-mark` and `column-change` also share the shape check, and `sort-mark` and `div-tables` share a detection file.

No task file holds an agent, so the sprint controller assigns one to each task.

## Acceptance tests for every task

Each task file points here:

- Every new test fails on the task's base commit and passes with the change.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass.
- `node scripts/comment-pointers.js --check` passes.
- `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- The manual test page gains a section at its end for the task's shape, with invented values and tester's notes. Its script holds no outside library.
- `node scripts/check-test-page.js` passes on the new section, or the pull request states why the check cannot read that section and what the session ran in headless Chromium in its place.
- The change edits no path the publish step of `.github/workflows/sprint-session.yml` lists as protected.

## Simplicity

Measured on a prototype of all five changes on `main` at 4d51faf, run through the extension suite and then discarded.

1. **Altitude.** Each change sits in the shared rule that causes the defect: the fingerprint comparison, the shape check, the settle wait, the rendered text read, and the geometry probe. None is a branch for one library.
2. **Size.** The product code grows by 11 lines, 15 added and 4 removed, before comments and tests:
   - `sort-mark`: 4 lines more.
   - `column-change`: 2 lines more.
   - `settle-wait-limit`: 1 line more.
   - `undrawn-cells`: 4 lines more.
   - `div-tables`: no growth, 2 lines replaced.
3. **Reuse and duplicates.** `column-change` calls the controller's one write of a table's settings. `div-tables` reads the existing list of layouts and the existing sample size. `undrawn-cells` returns the same text a cell with no rendered read returns today. The changes pass through no duplicated code.
4. **Removals.** The re-test after the page draws came out, because reading undrawn cells made it unnecessary. No setting, field, or state is added.
5. **Orphans.** The prototype leaves none. Each task checks again.
6. **Efficiency and bounds.**
   - `column-change` runs a full simplification after a column change. On a native table of 9,900 cells in headless Chromium, the shape change took 1,064 to 1,108 ms against 529 to 634 ms on `main`, five runs each. The re-apply observer watches no table above the cell cap of 10,000 cells, and runs at most once per longest wait while the page keeps changing.
   - `undrawn-cells` adds one browser call to each cell read, and a second one for a cell the browser lays out. Simplifying the same table took a median of 471 ms against 486 ms on `main`, five runs each, so the added calls show no measurable cost.
   - `div-tables` reads the layout of at most the sampled rows, 10 today, and only when the container has no listed layout.
   - `settle-wait-limit` and `sort-mark` add no repeated work of note: one comparison per page change, and one replacement per header cell.
7. **Vocabulary.** The tasks touch "shape fingerprint", "register", "table settings", "settle wait", "rendered text", and "geometry probe". `sort-mark` adds one row, "sort mark".
8. **Current behavior.** Run on `main` at 4d51faf, in headless Chromium on TanStack's own demos, built from source:
   - A sort on the virtualized rows demo turns the table off.
   - A sideways scroll on the virtualized columns and spreadsheet demos, a pin on the split pinning demo, and a hidden column on the column visibility demo each turn the table off.
   - The live trading demo, which updates without a pause, gets no table pillbox.
   - The performant column resizing demo, which delays the drawing of its rows, registered on 2 of 6 loads.
   - A right-click on the `<div>` tables of the column resizing and column sizing demos finds no table.
   - With the prototype, each of these demos gives the result under "Intent", and the performant demo registered on 6 of 6 loads with all 200 rows simplified.
   - The counts under "Intent" come from `main` at 82bc904. The prototype on that commit found a table at load on 62 of the 63 demos; the last one holds only input boxes. Every table it sorted, pinned, grouped, or scrolled stayed on.

## Dependency graph

```mermaid
flowchart TD
  t_column_change["column-change"]
  t_div_tables["div-tables"]
  t_settle_wait_limit["settle-wait-limit"]
  t_sort_mark["sort-mark"]
  t_undrawn_cells["undrawn-cells"]
  t_sort_mark --> t_column_change
  t_undrawn_cells --> t_div_tables
  t_column_change --> t_settle_wait_limit
  t_settle_wait_limit --> t_undrawn_cells
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 5 of 5 tasks done
> - 2h 9m elapsed
> - 5 tries · 2h 2m agent time

```mermaid
flowchart TD
  t_column_change["column-change<br/>merged · #1232"]
  t_div_tables["div-tables<br/>merged · #1237"]
  t_settle_wait_limit["settle-wait-limit<br/>merged · #1233"]
  t_sort_mark["sort-mark<br/>merged · #1229"]
  t_undrawn_cells["undrawn-cells<br/>merged · #1236"]
  t_sort_mark --> t_column_change
  t_undrawn_cells --> t_div_tables
  t_column_change --> t_settle_wait_limit
  t_settle_wait_limit --> t_undrawn_cells
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_column_change,t_div_tables,t_settle_wait_limit,t_sort_mark,t_undrawn_cells done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [sort-mark](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1224-tanstack-tables/tasks/sort-mark.md) | merged · #1229 | 1 | 48m | opencode |
| [column-change](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1224-tanstack-tables/tasks/column-change.md) | merged · #1232 | 1 | 14m | Claude Code |
| [settle-wait-limit](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1224-tanstack-tables/tasks/settle-wait-limit.md) | merged · #1233 | 1 | 10m | Claude Code |
| [undrawn-cells](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1224-tanstack-tables/tasks/undrawn-cells.md) | merged · #1236 | 1 | 12m | Claude Code |
| [div-tables](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1224-tanstack-tables/tasks/div-tables.md) | merged · #1237 | 1 | 36m | opencode |
| **Total** | 5 done | 5 | 2h 2m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

### Manual tests

- [ ] On `docs/test-pages/test-tables-1.html`, section 56: right-click a body cell in each `<div>` table; a table pillbox appears on that table's body, and pressing it rounds the body rows while the header row and first body row stay as written. (#1237)
- [ ] Section 55 of `docs/test-pages/test-tables-1.html`: follow its tester's notes. (#1236)
- [ ] Open section 54 of `docs/test-pages/test-tables-1.html` and follow its tester's notes. (#1233)
- [ ] On the manual test page, section 53: follow the tester's notes. (#1232)
- [ ] On the manual test page, section 23a: press both table pillboxes on, then press "Swap the column set". (#1232)
- [ ] On `docs/test-pages/test-tables-1.html` section 52, press the table pillbox and then a header button: the table pillbox stays on, the header text gains its sort mark, and every row in the new order shows the values the expected-value comment lists. (#1229)
- [ ] Press a different header button and then the first again: the sort mark moves and changes direction, and the values stay simplified. (#1229)

## Session lines

- [run sort-mark v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51174174817), published: Sprint session in run mode: 82 turns, 46m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.
- [run column-change v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51184260016), published: Sprint session in run mode: 52 turns, 12m, on `claude-opus-5-6` at medium effort.
- [run settle-wait-limit v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51187498744), published: Sprint session in run mode: 34 turns, 9m, on `claude-opus-5-6` at medium effort.
- [run undrawn-cells v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51189785402), published: Sprint session in run mode: 32 turns, 10m, on `claude-opus-5-6` at medium effort.
- [run div-tables v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51192299622), published: Sprint session in run mode: 67 turns, 35m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort.

## Improvements

Read from the sprint dashboard, the run records, each session's output folder, and the commits on `main`. Every task merged on its first try, with no retry, conflict session, replan, or halt, so neither improvement would have saved a try or a halt. The first could have saved agent time (estimate). The run records do not show how much time the second would have saved.

1. **Put the agent choice to the person when the dependency graph is one chain.** The five tasks ran one after another, so each session's length added to the sprint's elapsed time. The plan states that no task file holds an agent, and its "Decisions" do not list that choice. The sprint controller then assigned the agents in turn.
   - **Time:** The two opencode sessions hold 1 hour 25 minutes of the 2 hours 2 minutes of agent time: `sort-mark` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51174174817), 48 minutes) and `div-tables` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51192299622), 36 minutes). The three Claude Code sessions took 10 to 14 minutes each. Per turn, the opencode sessions took 31 and 34 seconds, and the Claude Code sessions 15 to 20 seconds (computed from each session's statistics).
   - **Size of the work:** The slower sessions did not have the larger changes. `div-tables` added 260 lines and `sort-mark` 187, tests and documents included, against 430 for `column-change`, which took 14 minutes on Claude Code.
   - **Money:** The session statistics report the opposite trade: about $0.13 for each opencode session, and $5.21 to $7.36 for each Claude Code session.
   - **Estimate:** At the Claude Code mean of this sprint, the two opencode sessions would have taken about 25 minutes, about 1 hour less, for about $12 more. The tasks differ, so the figure is rough.

   A task file can already hold an agent, but the sprint-plan skill has the planner leave the key out unless the person asks. The change: when the dependency graph is one chain, the skill has the planner state the time and the cost of each choice, ask the person, and record the answer under "Decisions".
2. **Compare a changed rule with every existing rule that reads its result, in the plan.** [#1198](https://github.com/ArieFisher/dynamic-rounding/issues/1198) holds this change for a task that adds a table shape or a table kind. This sprint shows the same gap for a task that changes a rule every table follows, so the comparison needs to cover that case too.
   - `column-change` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51184260016)) had the most turns of the Claude Code sessions, 52. The plan measured its product code at 2 lines more. The session also had to correct the pulse, the range status, the table pillbox of a table that is not active, and the limits on the placement checks (read from its `summary.md`). The plan names neither the pulse nor the placement checks, and its one case for a table that is not active covers the active table and the sidebar, not that table's own table pillbox. The plan also does not say what happens to a stacked table that breaks apart ([#1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231)) or to a column the page takes out and puts back ([#1230](https://github.com/ArieFisher/dynamic-rounding/issues/1230)).
   - `undrawn-cells` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/51189785402)): the plan's cases leave out a cell of several lines, a cell with a hidden fragment, and a cell with `display: contents`. The independent reviewer found a regression in the last one, which the session fixed. The first two can stay as written on `main` ([#1235](https://github.com/ArieFisher/dynamic-rounding/issues/1235)).
