---
plan_version: 1
---

# Sprint: TanStack tables

## Intent

TanStack Table is a code library for building tables. It draws no markup of its own, so a table built with it is a native table or a group of `<div>` elements that the page's developer wrote. The extension already finds most of these tables, but it misses some of them and turns others off while the user works.

TanStack publishes 63 React demos. On `main`, the extension finds a table at page load on 60 of them. Of the 37 demos whose table the test sorted, pinned, or grouped, the table stayed on in 12. Of the 7 demos whose table scrolls sideways, the table stayed on in 4.

Once this sprint ends:

1. A table stays on, and keeps its range expression, when the user sorts it and the header shows the sort direction as text.
2. A table stays on when the page changes its columns: a sideways scroll, a pinned column, a grouped column, or a hidden column.
3. A table that the page updates without a pause registers.
4. The extension reads a cell whose drawing the browser has put off.
5. A right-click finds a table built from `<div>` elements that set a flex or grid layout on their rows alone.

No task names TanStack in the code. Each task changes a general rule, so tables built any other way gain the same behavior.

## Out of this sprint

- **Identifiers after a checkbox column.** The first-column exclusion counts position alone, so row numbers in the second column still round. The product manager rejected a rule that reads a column's content.
- **Fast price feeds.** The re-apply observer runs one pass per longest wait while a table never stops changing, so a page that rewrites its cells faster shows originals between passes. The table registers after this sprint; its cells can still show originals.
- **Wide tables.** The table pillbox hides while the table's top-right corner sits outside a page area. That holds for every wide table on `main`.
- **A press while a server-drawn page is still starting.** React can then throw away the page's first copy of the table and draw a new one, which registers as a new table and shows the original. The same happens on `main`.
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

The comparison reads each header text with everything but letters and digits left out. The recorded fingerprint keeps the full text. Rejected: a list of sort marks, because pages use many symbols and a list would miss the next one. Rejected: dropping header texts from the fingerprint, because a table whose columns change while their count stays the same would then keep a range expression that points at other columns.

### Column changes: the settings carry over

On a shape change, the controller restores the originals, discards the registry entry, and registers the table fresh with the shipped defaults. The reason in the design document is the range expression, which is one of the table settings. The other settings do not depend on the columns.

The controller therefore keeps the table settings across the fresh registration, clears the range expression, and writes them through its one write of a table's settings. The write follows the activation, as every other write does. A table with no settings of its own still gets its lens from the lens choice. Every table kind takes the rule.

Rejected: keep the registry entry and update its fingerprint. The entry holds originals and a frozen max magnitude for cells the page may have replaced, and the restore before the discard is what keeps the extension's text out of the new originals. Rejected: keep the range expression when the column count stays the same, because the columns can still be different ones.

### The settle wait ends at the longest wait

Each page change cancels the settle wait's timer and starts a new one. Past the longest wait the new timer is due at once, but the next change cancels it before it runs, so on a page that never pauses no timer ever runs. The vocabulary already states the intended rule: one run per longest wait while the page never stops changing.

Past the longest wait, a change leaves the timer in place. The pending table's re-test and the re-apply observer share the settle wait, so both take the fix. Rejected: a second timer for the longest wait, which adds state that the burst's start already holds.

### Cells the browser has not drawn

A page can tell the browser to put off drawing elements that are off screen (`content-visibility: auto`). The browser then gives such a cell an empty rendered text. A table whose cells are all undrawn at the load-time scan fails the data test, and drawing them later changes nothing in the page, so no re-test runs. On a table that did register, the undrawn rows stay as written.

The rendered text of such a cell becomes all of the cell's text, which is the rule the vocabulary already holds for a cell the browser does not lay out. [MDN's page on `checkVisibility`](https://developer.mozilla.org/en-US/docs/Web/API/Element/checkVisibility) documents the browser call that tells an undrawn cell from a hidden one. A cell the page hides with `content-visibility: hidden` keeps its current reading.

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
   - `undrawn-cells` adds one browser call to each cell read, and a second one for a cell the browser lays out. Simplifying the same table took a median of 471 ms against 486 ms on `main`, five runs each, so the cost is inside the noise.
   - `div-tables` reads the layout of at most the sampled rows, 10 today, and only when the container has no listed layout.
   - `settle-wait-limit` and `sort-mark` add no repeated work of note: one comparison per page change, and one replacement per header cell.
7. **Vocabulary.** The tasks touch "shape fingerprint", "register", "table settings", "settle wait", "rendered text", and "geometry probe". `sort-mark` adds one row, "sort mark".
8. **Current behavior.** Run on `main` at 4d51faf, in headless Chromium on TanStack's own demos, built from source:
   - A sort on the virtualized rows demo turns the table off.
   - A sideways scroll on the virtualized columns and spreadsheet demos, a pin on the split pinning demo, and a hidden column on the column visibility demo each turn the table off.
   - The live trading demo, which updates without a pause, gets no table pillbox.
   - The performant column resizing demo, which puts off drawing its rows, registered on 2 of 6 loads.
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
