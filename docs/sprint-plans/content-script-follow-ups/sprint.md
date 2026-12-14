---
plan_version: 1
---

# Sprint: follow-ups from the content script refactor pass

## Intent

The refactor pass over the content script ([#1083](https://github.com/ArieFisher/dynamic-rounding/pull/1083)) found five decisions for the product manager. On 2026-12-14 the product manager chose the recommendation for each. Once this sprint ends:

1. The application model publishes every state-change topic about the active table, as the rule "Every action takes one path" in `docs/design.md` states. The controller publishes none of them, and the sidebar behaves as before.
2. The first simplification reads the range expression and the row count through the one simplification pass alone, with no guards of its own in front of it.
3. The term "held cell", and the sort result of the same name, read as "intact cell", so "held" keeps one meaning: a value left as written.
4. A pending table's settle wait has a longest wait, as the re-apply observer's settle wait has.
5. `docs/design.md` records the redraw read and the lens choice as reads with no cell cap, with the reason the cost is accepted.

The plan starts from `main` after [#1083](https://github.com/ArieFisher/dynamic-rounding/pull/1083) merges: task `held-cell-rename` renames the vocabulary row that pull request adds.

## Out of this sprint

- The range status topics, `state:rangeError` and `state:rangeOk`, which the controller also publishes itself. The product manager's decision covered the active-table notices alone.
- A cell cap on the redraw read or on the lens choice. Decision 5 accepts the cost; a later sprint adds a cap only if a large table feels slow.
- Every other file and behavior.

## Decisions

The product manager's choices on 2026-12-14, each the recommendation put to them:

- **The model publishes the active-table notices.** The model, not the controller, publishes the notices for an activation, a table switch, and a discarded active table. Whether these stay three topics or become one topic with a cause is the session's choice, under "Collapse a path before opening a second one" in `AGENTS.md`.
- **A pending table gets a longest wait.** It takes the same longest wait as the re-apply observer, held once in the detection settings.
- **The redraw read keeps no cell cap.** The cost is accepted and written down.
- **"Held cell" becomes "intact cell".** The product manager approved a rename, with "unchanged simplified cell" as an example. This plan uses "intact cell" because the sort result needs a one-word name beside "fresh" and "rewritten".

One decision changed after a check on `main`:

- **The empty table case is a cleanup, not a defect fix.** The refactor pass reported that a table turned on while it holds no rows never re-applies when rows arrive. On `main` at f1e8049, no product path reaches that case: the data test requires a row with two or more cells, so a registered table's recorded shape holds at least 2 columns. A table that later holds no rows reads 0 columns, so the shape check runs before every press and every apply, discards the entry, and the first simplification never runs on it. The first simplification's own guards therefore duplicate the pass's guards on a path no product caller reaches, and task `first-simplification-guards` removes them as a behavior-preserving refactor.

## Acceptance tests for every task

Each task file points here. Each one holds for the task's branch head, and the check scripts hold at each commit:

- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- `node scripts/check-test-page.js <n>` gives the same output on the branch as on `main` for every section from 2 to 60, except where the task's goal changes a section's expected result.
- Each living document the change invalidates is updated in the same branch, under "Documents track behavior" in `AGENTS.md`.

## Design

### Task order

Every task edits the content script, the design document, or the vocabulary, and most edit two of them, so parallel sessions would conflict. The tasks form one chain, in alphabetical order, which also puts the riskiest task first: moving the active-table notices into the model changes which component publishes what, and the tests that pin each publisher change with it.

### The active-table notices

The sidebar flashes on every right-click activation, the active table included, and writes a debug row on a table switch. A model that publishes only when the active table changes would drop the flash on a second right-click of the same table. The goal therefore fixes the sidebar's behavior, not the mechanism.

Rejected: leaving the controller as publisher and rewriting the design rule. The rule's reason, that each field changes in one place, holds for the active table as for any other field.

### The pending table's longest wait

The re-apply observer bounds a burst of page edits with `reapplyMaxWaitMs`. A pending table under constant page changes waits for the page to go quiet, which on a page that never goes quiet is never. One detection setting holds the longest wait for both, named for both uses. The pending re-test cap counts failed re-tests, so a faster re-test rate reaches the cap sooner: at one re-test per second, 100 re-tests take 100 seconds. The session states the new rate in the comment beside `pendingRetestCap`.

Rejected: a separate longest wait for pending tables. No requirement sets the two apart, and a second setting is a second place to change.

### The redraw read's cost

On `main`, the redraw read runs one simplification pass with nothing written, over every cell of the active table, on opening, on each activation or table switch, on every settings notice, and when the active table's entry is discarded. The lens choice runs another at a table's first activation. The detection settings record that a pass over 10,000 cells took 44 to 57 milliseconds in Chrome. The rule "Every walk, wait, and count has a cap" lists no exception for either read, so the design document states the exception and its reason.

## Simplicity

1. **Altitude.** Each task sits at its root cause. The active-table notices move to the model, the one component the design rule names, rather than adding a forwarding step. The longest wait widens the existing settle wait, which already takes one, rather than adding a timer. The guard removal collapses two guards into the pass that already holds them.
2. **Size.** `active-table-notices` moves code and is expected to stay the same size or shrink, if the three topics merge into one. `first-simplification-guards` removes about 8 lines (an estimate). `held-cell-rename` keeps the size. `pending-wait-limit` adds one argument to one call and renames a setting. `sidebar-read-cost` adds one design sentence.
3. **Reuse and duplicates.** `restartSettleWait` already takes a longest wait; the pending table passes one. The pass's own range-expression and row-count guards replace the first simplification's copies. The model's existing `setActiveTable` is the one place the active table changes, so it is where the notices go.
4. **Removals.** The first simplification's guards come out. If the three active-table topics merge, two topic entries come out of the topic list.
5. **Orphans.** The rename leaves no reader of "held". The guard removal leaves no unreachable branch in the first simplification. If topics merge, no subscriber of a removed topic remains.
6. **Efficiency and bounds.** The longest wait raises a pending table's re-test rate under constant page changes to at most one re-test per `reapplyMaxWaitMs` (1,000 milliseconds today). The re-test cap of 100 still bounds the total, at about 100 seconds; at the cap the content script drops the observer, as on `main`. The sprint runs 5 tasks in one chain. Each session runs at most 120 turns in a session leg and 60 minutes (the sprint session workflow). The sprint controller allows 2 tries per task at a plan version and 3 replans per sprint (`scripts/sprint-controller.js`); at a cap it opens a plan-change issue or halts.
7. **Vocabulary.** application model, state-change topic, active, activate, controller, sidebar, redraw read, lens choice, cell cap, pending table, settle delay, settle wait, re-test cap, detection settings, re-apply observer, first simplification, range expression, held cell (renamed to intact cell), rewritten cell, left as written. The rename changes one row; `pending-wait-limit` updates the settle delay, settle wait, and pending table rows; `sidebar-read-cost` updates the cell cap row.
8. **Current behavior.** Checked on `main` at f1e8049. The content script publishes `state:tableActivated`, `state:tableSwitched`, and `state:activeTableDiscarded`, and the model's `setActiveTable` publishes nothing. `holdPendingTable` calls `restartSettleWait` with no longest wait. `roundTable` checks the range expression and the row count before the pass checks both again. The empty table case does not reproduce, as Decisions states. The redraw read and the lens choice each run one pass with no cell cap.

## Dependency graph

```mermaid
flowchart TD
  t_active_table_notices["active-table-notices"]
  t_first_simplification_guards["first-simplification-guards"]
  t_held_cell_rename["held-cell-rename"]
  t_pending_wait_limit["pending-wait-limit"]
  t_sidebar_read_cost["sidebar-read-cost"]
  t_active_table_notices --> t_first_simplification_guards
  t_first_simplification_guards --> t_held_cell_rename
  t_held_cell_rename --> t_pending_wait_limit
  t_pending_wait_limit --> t_sidebar_read_cost
```
