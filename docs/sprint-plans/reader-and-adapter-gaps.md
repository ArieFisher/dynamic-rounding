# Sprint Plan: The test gaps in the date reader, the table adapters, and the identifier reader

**Status:** APPROVED
**Created:** 2026-12-01
**Base branch:** main (5ce02ba)
**Slug:** reader-and-adapter-gaps

## Context

The extension's tests miss 195 of the 661 planted bugs in three product files, measured with `measure --files` on `main` at 5ce02ba on 2026-12-01. The counts match the 2026-11-27 measurement.

| Product file | Planted bugs | Not caught |
| --- | ---: | ---: |
| The date reader (`lib/dr-number/dates.js`) | 296 | 87 |
| The table adapters (`lib/dr-table/adapters.js`) | 226 | 58 |
| The identifier reader (`lib/dr-number/identifiers.js`) | 139 | 50 |

By area, from the same measurement:

| Area | Not caught |
| --- | ---: |
| **Date reader** | |
| Years bound to an era marker: the dotted and capital markers, digits before and after the marker | 31 |
| Month names, month numbers, and the month range | 19 |
| Date shapes, ordinal suffixes, the date's edges, the day range, and the bare year range | 19 |
| Clock times, AM and PM, ISO date-times, a race time's fraction, and the time step | 18 |
| **Table adapters** | |
| Reading a grid's rows and cells: row groups, cell roles, a cell's own descendants, the pinned pane's row key, and the fallbacks to vendor classes and children | 25 |
| Merge spans and grid columns: span values, the zero and cap forms, and the columns a merge above holds | 13 |
| Column-first grids and the own-children scope the geometry probe reads | 12 |
| The style probe's defaults: no box, no offset width, no computed style | 8 |
| **Identifier reader** | |
| IP addresses: the IPv4 octet ranges and the IPv6 forms | 23 |
| Phone numbers, digit groups split by whitespace, email and web addresses, ISBNs, postal codes, and leading zeros | 17 |
| Finding identifiers: the number runs a leading zero sits in, whether an identifier fills the cell, and the web-or-email cell test | 10 |

Most date and identifier gaps are pattern changes: a removed quantifier, alternative, or class member. No test holds a cell whose text needs the removed part. The adapter gaps sit in branches that no fake table reaches: a grid whose pinned pane pairs rows by key, a merge span of zero or past the cap, a column-first grid, an element with no box.

Outcome: tests catch the 195 planted bugs, or the pull request of each sprint lists a planted bug with the reason no test can tell it apart from the original code.

Terms used below, added to `docs/vocabulary.md` on this branch:
- **Date reader.** The step that finds the dates and clock times in a cell's text, and the years an era marker binds.
- **Identifier reader.** The step that finds every identifier in a cell's text, and whether each fills the cell.

## 1. Repo Survey

- **Languages.** JavaScript for the extension, the Sheets library, and the Claude Code plugin; Python for `python/`. No package file at the repository root; every script runs on Node alone.
- **The extension suite.** The runner joins the test pieces in order-list order and runs them as one script. 5,005 assertions pass on 5ce02ba.
- **The planted bug script** (`scripts/planted-bugs.js`). `measure --files` plants bugs in the named product files only. `prove` reruns every caught planted bug at a branch head. `CONTRIBUTING.md`, "Measuring the extension tests", describes both.
- **The date reader and the identifier reader** are pure functions of a cell's text. The number tests already reach them from a cell's text through the column helpers in the test helpers (`simplifyColumn`, `roundDateColumn`, `roundTimeCell`), which run the classification ladder, the placement step, and the table step, and return the written text. No fake page is needed.
- **The table adapters** read a page's markup. The test helpers hold one builder for the table page, `rwEl`, and its drawing function `rwDrawTable`, which draws one table as either kind from the same sections, with header cells, merge spans, row groups, and nested tables. The detection tests draw with it most, and the controller, pillbox, rounding pass, and table registration tests also call it. Its elements match role, class, and tag selectors, and hold attributes, text pieces, and parent links. Two gaps matter here: every element measures the same fixed box, and an element has no `hasAttribute`, so a native cell's merge span reads from its property alone.
- **The fake element** (`makeFakeElement`, on branch `refactor/one-fake-element`). That branch merges the pillbox and sidebar fake pages' element builders into this one builder. It keeps attributes, classes, children, listeners, dataset values, and a box size a test sets with `setBox`. It builds controls, not tables: its `querySelector` creates one child per selector, and its `matches` returns false. The table page builder stays separate; the previous plan put table builders out of scope.

## 2. Repo Conventions

- **Version files.** `chrome-extension/manifest.json`, `claude-code-plugin/.claude-plugin/plugin.json`, `js/src/entry.js` (its `[VERSION]` line), `python/pyproject.toml`. `scripts/bump-versions.py` holds the table.
- **Version-bump workflow.** Detected at `.github/workflows/bump-version.yml`. Sprint branches never touch version files.
- **Test command.** `node chrome-extension/tests.js && (cd js && node tests.js) && node js/doc-tests.js && node claude-code-plugin/tests.js && node scripts/build-sheets.js --check`
- **Gate command.** `scripts/check-files.sh --staged && scripts/check-vocab.sh --staged`
- **Build command.** `node scripts/build-sheets.js`; no sprint here changes a shared library file.
- **Branch naming.** `fix/` for the gap tests, as `fix/sidebar-gap-tests` did in the previous plan.
- **Dependent policy.** `after-merge`. CI runs only on pull requests based on `main`.
- **Commit convention.** Conventional Commits.
- **PR template.** None. `AGENTS.md`, "Text on GitHub", holds the pull request rules.

## 3. Design

### 3.1 Tests send what the page sends and check what the user sees

**What.** The previous plan's rule 3.2 holds. A date or identifier test sends a cell's text and checks the cell's written text: a date cut at its granularity, an identifier left as written, the numbers around it rounded. An adapter test draws a table and checks which cells round and what each holds after a pass, under the first-row and first-column exclusions or a range expression, which read each cell's grid column. No test calls a reader's inner pattern or reads the adapter's row entries.

**Why.** A test of the written text survives a rewrite of the readers, as the stretch rules refactor rewrote the ladder's result. A planted bug that changes no written text and no rounded cell is not a gap a user can meet; the pull request lists it with that reason.

**Alternative.** Calling `findDates`, `findIdentifiers`, or the adapter's `getRows` and checking their fields. Rejected: it pins the inner shape, and the previous plan's rule forbids it.

### 3.2 Adapter tests draw both table kinds

**What.** Every adapter test that a native table can express draws the table as both kinds with `rwDrawTable` and checks the same written text on each. A test of a grid-only feature (a pinned pane, a vendor class, a column-first grid, a grid with no roles) draws a grid alone.

**Why.** `AGENTS.md`, "Table kinds behave alike". The merge span code reads the HTML attribute on one kind and the ARIA attribute on the other, so a test on one kind leaves half the rule untested.

### 3.3 The table page builder gains the box rule from the fake element

**What.** The adapter sprint widens the table page builder: an element answers `hasAttribute`, a native cell carries the `colSpan` and `rowSpan` properties a page cell carries (1 with no attribute), and a test sets an element's box. The box rule moves out of the fake element into one helper both builders call, so the two builders share one box rule.

**Why.** The column-first and style probe gaps need elements with distinct boxes, and the merge span gaps need a cell whose property and attribute differ, as on a real page. Widening the existing table builder opens no second path (`AGENTS.md`, "Collapse a path before opening a second one"). Moving the box rule to one helper keeps one copy of it.

**Alternative.** Merge the table page builder into the fake element first, in a `refactor/` sprint, and draw the adapter tests with the merged builder. Rejected: the two builders answer selectors in opposite ways (the fake element creates a child per selector; the table builder matches selectors over its tree), so the merge changes the 84 call sites of the table page builder's element function, across the helpers and the detection, controller, and rounding pass tests, for one shared box rule. The product manager chose this design over the merge (Decisions Log, 2026-12-01).

**Implication.** The adapter sprint changes the fake element's box code, which branch `refactor/one-fake-element` creates, so it starts after that pull request merges.

### 3.4 The planted bug script measures each gap sprint

**What.** Each sprint runs `measure --files <its product file>` at its branch head. Its pull request lists any planted bug still uncaught, each with the reason no test can tell it apart from the original code.

**Why.** The script found the gaps, so the same script shows they closed (previous plan, 3.3).

## 4. Sprint List & Dependency Graph

### Sprint List

| Sprint | Goal | Depends on | Starts after |
| --- | --- | --- | --- |
| `date-reader-gap-tests` | Tests catch the date reader's 87 uncaught planted bugs. | none | this plan merges |
| `identifier-reader-gap-tests` | Tests catch the identifier reader's 50 uncaught planted bugs. | none | this plan merges |
| `table-adapter-gap-tests` | The table page builder gains boxes and attributes, and tests catch the table adapters' 58 uncaught planted bugs. | none in this stack | the `refactor/one-fake-element` pull request merges |

**Why side by side.** The three sprints test three product files, and none uses another's tests or helpers. The date and identifier sprints add tests to different sections of the number test piece and touch no helper, so they need nothing from `refactor/one-fake-element`. The adapter sprint edits the helpers, including the fake element's box code, so it waits for that branch to merge.

**Shared file.** The date and identifier sprints both add to the number test piece: the date tests under the existing date and time sections, the identifier tests under the existing identifier section. Separate sections keep the two diffs apart; whichever merges second merges `main` into its branch.

**No spike.** Each sprint measures its own result, and the suite finds any broken test.

### Dependency Graph

```mermaid
flowchart TD
    base[main]
    ofe["refactor/one-fake-element<br/>(previous plan, outside this stack)"]
    s1["date-reader-gap-tests<br/>tests catch 87 planted bugs"]
    s2["identifier-reader-gap-tests<br/>tests catch 50 planted bugs"]
    s3["table-adapter-gap-tests<br/>widen the table page builder, tests catch 58 planted bugs"]
    base --> s1
    base --> s2
    base --> ofe
    ofe -. merges first .-> s3
```

## 5. Sprint Definitions

### date-reader-gap-tests

- **Branch:** `fix/date-reader-gap-tests`
- **Goal:** Tests catch the date reader's 87 uncaught planted bugs.
- **Scope:**
  - Number test piece, new case tables under the date and time sections, by area:
    - Era-marked years: each dotted marker with and without its last dot, in both letter cases ("500 B.C.", "500 b.c", "A.D. 1066", "300 B.C.E.", "1400 A.H.", "10,000 B.P."); each capital marker, including "AH" and "BP"; a marker with no space before or after the year; a year with a comma group. Each year stays as written, and a number elsewhere in the cell rounds.
    - Months: every full and short month name, including "April", "July", "September", "October", "Aug", "Oct", and "Nov", at month and quarter granularity, so each month's number shows in the written quarter or month; month numbers 12 and 13 in an all-numeric date.
    - Date shapes: each named-month and all-numeric shape with a multi-space gap; the "2nd" and "3rd" suffixes; a date at the end of the text; day 31 and day 32; the bare years 1900, 1899, 2099, and 2100 alone in a cell; a cell that holds no text.
    - Clock times and ISO date-times: "a.m.", "AM", "pm", and "P.M." with and without a space; an ISO date-time with a "T" and with a space; minute 59 and second 59; hour 0; a time followed by a decimal fraction ("Lap 3:43.13") left as written; a time whose rounded value equals its written value.
- **Out of scope:** any change to the date reader; the identifier reader; the column post-pass for ambiguous dates, which another file holds.
- **Acceptance criteria:**
  - `measure --files chrome-extension/lib/dr-number/dates.js` at the branch head catches each of the 87 planted bugs, or the pull request lists it with the reason no test can tell it apart.
  - The test command and the gate command pass.
- **Depends on:** none.
- **Complexity:** M.
- **Dev notes:**
  - Enter through the column helpers (`simplifyColumn`, `roundDateColumn`, `roundTimeCell`) and check written text. A month's number shows only at a granularity that writes it: quarter shows January against April, and month on an all-numeric date shows the month digits.
  - Era-marked years reach the user as a year that stays as written while the cell's other numbers round; put a second number in each era cell, so a lost mask shows as a rounded year.
  - Some changes may write the same text, e.g. a quantifier removed from an optional dot that the next part also accepts. List those in the pull request with the input that shows no difference.

### identifier-reader-gap-tests

- **Branch:** `fix/identifier-reader-gap-tests`
- **Goal:** Tests catch the identifier reader's 50 uncaught planted bugs.
- **Scope:**
  - Number test piece, new case tables under the identifier section, by area:
    - IP addresses: IPv4 octets at 0, 9, 10, 99, 100, 199, 200, 249, 250, 255, and 256; every IPv6 form, full and with "::" in each placement, with groups that start with "0".
    - Other shapes: phone numbers with and without the "1", "+1", and "+" leads and with each separator; digit groups split by more than one space; email addresses with a one-letter name and domain label; "ISBN:" with and without whitespace; Canadian and UK postal codes with and without the space; a web address with "http" and "https"; a leading-zero run followed by a dot that ends a sentence.
    - Finding identifiers: a leading-zero run inside a longer comma-grouped and space-grouped number, after a minus sign, and alone; an identifier with a sentence period after it; a cell that holds no text; a web or email address that fills the cell beside one that does not.
  - Each case sends a cell's text and checks its written text: an identifier stays as written, and the numbers around it round.
- **Out of scope:** any change to the identifier reader; the allow list, which is not built.
- **Acceptance criteria:**
  - `measure --files chrome-extension/lib/dr-number/identifiers.js` at the branch head catches each of the 50 planted bugs, or the pull request lists it with the reason no test can tell it apart.
  - The test command and the gate command pass.
- **Depends on:** none.
- **Complexity:** S.
- **Dev notes:**
  - An identifier counts in two ways: when it fills the cell, the whole cell stays as written; inside words, only the identifier stays. Cover both for each shape the measurement lists.
  - The IPv6 class-member changes remove "0" from the hex digit class; a group that holds "0" in each of its positions shows the change.

### table-adapter-gap-tests

- **Branch:** `fix/table-adapter-gap-tests`
- **Goal:** The table page builder gains boxes and attributes, and tests catch the table adapters' 58 uncaught planted bugs.
- **Scope:**
  - Helpers:
    - One box helper holds the box rule; the fake element and the table page builder both call it, and a test sets any element's box.
    - The table page builder's elements answer `hasAttribute`, and a native cell carries `colSpan` and `rowSpan` properties of 1 when it has no attribute.
  - Tests, by area, in the detection tests, which hold the adapter tests today:
    - Merge spans and grid columns, on both kinds: spans of 0, 1, 2, 1000, 1001, a negative value, text that is not a number, and a native cell with an ARIA span and no HTML span; a rowspan of 0 holding its column to the table's end; a merge above that ends one row before the next merge. Each checks, under the first-column exclusion or a range expression, which cells round.
    - Reading a grid: a grid with no row groups, with row groups, and with a row outside every group; cells by role, by vendor class, and by children; a grid inside a cell of another grid; a pinned pane whose rows pair with the main rows by `data-row`, by `data-index`, and by position.
    - Column-first grids and the own-children scope: a div layout whose children stand side by side, with one, two, and three boxed children; children with different child counts; a column longer than the cell budget.
    - The style probe's defaults: an element with no box, a zero box, and a box of width or height alone; an element with no offset width. Each checks whether the element registers as a table and which cells round.
- **Out of scope:** any change to the adapters; merging the table page builder into the fake element (section 6); the older table stubs in the helpers.
- **Acceptance criteria:**
  - `measure --files chrome-extension/lib/dr-table/adapters.js` at the branch head catches each of the 58 planted bugs, or the pull request lists it with the reason no test can tell it apart.
  - `prove` against a `measure` of the branch's base passes, so the helper change loses no catch.
  - The test command and the gate command pass.
  - The helpers hold one copy of the box rule.
- **Depends on:** none in this stack. Starts after the `refactor/one-fake-element` pull request merges.
- **Complexity:** M.
- **Dev notes:**
  - Commit the helper change first and run the suite on it alone, so a failure points at the helper, not a new test.
  - The default style probe tests run with no `getComputedStyle` in the suite's scope; a planted bug that only matters where a page supplies one is a candidate for the equivalent list.
  - An unknown read scope throws, and no caller sends one. The planted bug that skips the throw has no reader a user meets; list it if no test reaches it.

## 6. Open Questions

None. The question below is resolved; the Decisions Log holds the answer.

### Merge the table page builder into the fake element first? (resolved: Option A)

**TL;DR.** The adapter tests need boxes and attributes on fake table elements. Two ways to get them: widen the table page builder and share the box rule (this draft), or merge the table page builder into the fake element first.

- **Option A, chosen.** The adapter sprint widens the table page builder and moves the box rule to one helper both builders call. Three sprints, side by side. Two element builders remain: one for controls, one for tables.
- **Option B.** A `refactor/one-page-element` sprint merges the table page builder into the fake element, proven by `prove`, before the adapter sprint. One element builder for every fake page. Cost: the merged builder must answer selectors both ways, across the table page builder's 84 call sites, and the adapter sprint waits on a second refactor. Four sprints; the adapter sprint depends on the refactor.

**Recommendation.** Option A. It gives one copy of every rule the adapter tests need, and the merge's cost buys one builder where the two serve different callers. Option B can follow as its own plan.

## 7. Out of Scope (Separate Sprint-Stack)

- **The capture renderer's uncaught planted bugs** (45 at the 2026-11-27 measurement). The product manager ranked them not a priority.
- **Any change to product code.** A planted bug no test can tell apart stays listed, not removed from the code.
- **The older table stubs in the helpers.** Several builders predate the table page builder; merging them is setup work with no gap behind it.

## Simplicity

1. **Size.** The product code does not change. Estimates, not measured:
   - `date-reader-gap-tests` adds about 150 to 300 lines of case tables (a guess), for the requirement that the tests catch the date reader's planted bugs.
   - `identifier-reader-gap-tests` adds about 80 to 150 lines of case tables (a guess).
   - `table-adapter-gap-tests` adds about 15 to 25 lines to the helpers (the box helper, `hasAttribute`, the span properties) and removes the fake element's own box code; it adds about 250 to 450 lines of tests (a guess).
   - Net: the test pieces grow by about 500 to 900 lines; no setup is copied.
2. **Duplicates.** The adapter sprint passes through two element builders. The box rule both need moves to one helper in that sprint. The full merge of the builders is Option B in section 6. The date and identifier sprints reuse the column helpers and add no setup.
3. **Removals.** No sprint adds a stored field, setting, or step. The two vocabulary rows define terms the plan and its pull requests use.
4. **Orphans.** None: the fake element's box code is replaced by the call to the shared helper in the same sprint.
5. **Bounds.**
   - **Measurement time.** The three files took 957 seconds with 3 workers on 2026-12-01 (661 planted bugs, 1.4 seconds each). By file, an estimate in proportion: dates about 430 seconds, adapters about 330, identifiers about 200, per measurement. The previous gap sprint measured three times; the same holds here.
   - **Proof time.** `prove` in the adapter sprint reruns every caught planted bug of the whole suite, about 2,070. Estimate: about 70 minutes with 3 workers (the previous plan's figure).
   - The script's own time cap per planted bug and its 10,000 planted bug cap apply. Nothing else waits, retries, or walks page content.
6. **Current behavior.** Checked on `main` at 5ce02ba on 2026-12-01:
   - the 195 uncaught planted bugs, by `measure --files` on the three files, grouped by function and then by area;
   - the extension suite's 5,005 passing assertions, by running it;
   - that the date and identifier tests reach the readers through the column helpers, by search;
   - that the table page builder measures one fixed box and lacks `hasAttribute`, and that the fake element on `refactor/one-fake-element` holds `setBox` and creates a child per selector, by reading both.

## Verification

- **Every sprint** runs the test command, the gate command, and `measure --files` on its product file.
- **`table-adapter-gap-tests`** also runs `prove`.
- **Reviews:** each pull request gets an independent code-reviewer pass before merge.
- **No manual test on the test page:** no sprint changes what a user sees.

## Decisions Log

- 2026-12-01: Initial draft generated by the sprint-plan skill.
- 2026-12-01: The product manager chose Option A in section 6: the adapter sprint widens the table page builder and shares the fake element's box rule, and the two element builders stay separate. A merge of the builders can follow as its own plan.
