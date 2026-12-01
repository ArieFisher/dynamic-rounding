# Sprint Plan: One fake page for the pillbox tests, and the sidebar's test gaps

**Status:** PROPOSED
**Created:** 2026-12-01
**Base branch:** main (f60e281)
**Slug:** test-setup-and-sidebar-gaps

## Context

Two problems in the extension suite, measured on `main` at f60e281 on 2026-12-01.

**The tests repeat their setup, not their assertions.** The test-dedup plan trimmed assertions and stopped after two sample passes, because the whole trim was estimated at 2 to 3% of test lines (its Decisions Log, 2026-11-28). Of the 30,234 lines in the extension's test pieces, 20% are assertion calls, 17% comments, 10% blank, and 52% setup: the fake tables and fake pages the product code runs against. The largest repeated block is the fake page the table pillbox builds its button in. The pillbox tests copy it 10 times, and the helpers hold 3 more variants. A shared version exists in the helpers, and other test pieces call it about 70 times; the pillbox tests never call it.

**The sidebar's tests miss a third of its planted bugs.** 96 of the sidebar's 269 planted bugs go uncaught:

| Area | Not caught |
| --- | ---: |
| Lens control: dragging and arrow keys on the thumbs, coupling the thumbs | 36 |
| Capture form: the mark buttons, the capture size warning, assembling and saving | 30 |
| Status text: which message stays when a range error and a settings write race | 13 |
| Bound tab: filtering messages from other tabs | 9 |
| Lens preview formatting, drawing the controls, the sidebar flash | 8 |

The cause is the sidebar's fake page. Its elements discard what the sidebar writes: setting an attribute does nothing, appending a child does nothing, and every element measures zero by zero. A test cannot see a pressed mark button, a shown warning, or a thumb's position.

Outcome, in three steps:
1. The pillbox tests call the shared fake page.
2. The sidebar's fake page keeps what the sidebar writes, and new tests catch the 96 planted bugs.
3. The two fake element builders merge into one.

Term used below, added to `docs/vocabulary.md` in sprint `sidebar-gap-tests`:
- **Fake element.** An object a test piece builds in place of a page element. It keeps the attributes, classes, children, listeners, dataset values, and box size that the product code writes, so a test can read them back.

## 1. Repo Survey

- **Languages.** JavaScript for the extension, the Sheets library, and the Claude Code plugin; Python for `python/`. No package file at the repository root; every script runs on Node alone.
- **The extension suite.** The runner joins the test pieces in order-list order and runs them as one script. `eq` is the one assertion function; 2,987 call sites give 4,568 assertions at run time. Every suite passed on f60e281.
- **The planted bug script** (`scripts/planted-bugs.js`). `measure` records which planted bugs each assertion catches; `--files` limits planted bugs to named product files. `prove` reruns every caught planted bug on a branch that changes only test pieces and fails if one is lost.
- **The shared pillbox fake page.** `withTablePillboxDocumentMock` in the helpers replaces `document.createElement`, `document.body`, and the window scroll values, runs a callback, and restores them. Its body records no children, so a test cannot reach the pillbox's button through it. The pillbox piece's 10 copies record the body's children in a local list, `appendedToBody`.
- **The sidebar's fake page.** `makeIssue251SidebarHarness` in the helpers loads the sidebar's whole source against fake elements; the sidebar piece calls it at 15 sites. Its element builder records listeners and classes. Its `setAttribute`, `getAttribute`, and `appendChild` keep nothing, and `getBoundingClientRect` returns zeros.

## 2. Repo Conventions

- **Version files.** `chrome-extension/manifest.json`, `claude-code-plugin/.claude-plugin/plugin.json`, `js/src/entry.js` (its `[VERSION]` line), `python/pyproject.toml`. `scripts/bump-versions.py` holds the table.
- **Version-bump workflow.** Detected at `.github/workflows/bump-version.yml`. Sprint branches never touch version files.
- **Test command.** `node chrome-extension/tests.js && (cd js && node tests.js) && node js/doc-tests.js && node claude-code-plugin/tests.js && node scripts/build-sheets.js --check`
- **Gate command.** `scripts/check-files.sh --staged && scripts/check-vocab.sh --staged`
- **Build command.** `node scripts/build-sheets.js`; no sprint here changes a shared library file.
- **Branch naming.** `refactor/` for setup changes that leave what the suite checks unchanged; `fix/` for the gap tests, as `fix/tests-that-catch-nothing` did in the test-dedup plan.
- **Dependent policy.** `after-merge`. CI runs only on pull requests based on `main`.
- **Commit convention.** Conventional Commits.
- **PR rules.** `AGENTS.md`, "Text on GitHub".

## 3. Design

### 3.1 Widen what exists before merging

**What.** Sprints 1 and 2 each widen an existing fake page: the shared pillbox fake page gains a record of the body's children, and the sidebar's fake element gains attributes, children, and a box size. Sprint 3 then merges the two element builders into one.

**Why.** Neither sprint adds a builder, so neither opens a second path (AGENTS.md "Collapse a path before opening a second one"). Doing the merge last lets sprints 1 and 2 run side by side instead of in a chain.

**Alternative.** Merging the builders first, then writing the gap tests on the merged builder. Rejected: it put every sidebar sprint behind the merge and took five sprints.

### 3.2 Gap tests drive the sidebar the way a user does

**What.** Each gap test sends what a user or the page sends — a pointer down, move, and up on a thumb; an arrow key; a click on a mark button; a bus message — and checks what the user sees or what the sidebar sends: a thumb's position, a button's pressed state, the warning's text and visibility, the status text, a settings write or state pull. No test reads the sidebar's internal variables.

**Why.** A test of what the user sees survives a rewrite of how the sidebar gets there.

### 3.3 The planted bug script measures the gap sprint

**What.** `sidebar-gap-tests` runs `measure --files chrome-extension/sidebar.js` at its branch head. The pull request lists any of the 96 still uncaught, each with the reason no test can tell it apart from the original code.

**Why.** The script found the gaps, so the same script shows they closed.

## 4. Sprint List & Dependency Graph

### Sprint List

| Wave | Sprint | Goal | Depends on |
| --- | --- | --- | --- |
| 1 | `pillbox-shared-fake-page` | The pillbox tests call the shared fake page instead of their 10 copies. | none |
| 1 | `sidebar-gap-tests` | The sidebar's fake element keeps what the sidebar writes, and tests catch the 96 planted bugs. | none |
| 2 | `one-fake-element` | One fake element builder serves both fake pages; the helpers' 3 variants call the shared fake page. | `pillbox-shared-fake-page`, `sidebar-gap-tests` |

**Why this order.** Sprints 1 and 2 touch different test pieces and different helpers, so they run side by side. Sprint 3 merges what both produce.

**No spike.** The proof in each refactor sprint finds any lost catch, and the suite finds any broken test.

### Dependency Graph

```mermaid
flowchart TD
    base[main]
    s1["pillbox-shared-fake-page<br/>pillbox tests call the shared fake page"]
    s2["sidebar-gap-tests<br/>widen the sidebar's fake element, add tests"]
    s3["one-fake-element<br/>merge the two builders"]
    base --> s1
    base --> s2
    s1 --> s3
    s2 --> s3
```

## 5. Sprint Definitions

### pillbox-shared-fake-page

- **Branch:** `refactor/pillbox-shared-fake-page`
- **Goal:** The pillbox tests call `withTablePillboxDocumentMock` instead of building their own fake page.
- **Scope:**
  - Helpers: the shared fake page records the body's children and passes them to its callback.
  - Pillbox piece: the 10 inline copies call it.
- **Out of scope:** the helpers' 3 variants (sprint `one-fake-element`); the sidebar; any new assertion or change to what an assertion checks.
- **Acceptance criteria:**
  - The extension suite reports 4,568 assertions, all passing.
  - `prove` against a `measure` of the branch's base passes.
  - The pillbox piece holds no replacement of `document.createElement`.
- **Depends on:** none.
- **Complexity:** S.
- **Dev notes:**
  - The copies restore the page before they dispatch events on the button; the shared fake page restores at the end of its callback, so the dispatches move inside the callback or run on the button the callback hands back.
  - A copy that sets a flag the shared fake page does not keeps that line beside its call.
  - The comment above the shared fake page says it returns `{ restore }`; it runs a callback. Correct the comment.

### sidebar-gap-tests

- **Branch:** `fix/sidebar-gap-tests`
- **Goal:** Tests catch the sidebar's 96 uncaught planted bugs.
- **Scope:**
  - Helpers: the sidebar's fake element keeps attributes, children, and a box size a test can set.
  - Sidebar piece: new tests, by area:
    - Lens control: dragging either thumb across stops and past either end; dragging the other thumb uncouples the thumbs, and a drag back to the top thumb's stop recouples them; arrow keys in all four directions and at both ends; a key that is not an arrow; a thumb already at its target stop sends no settings write.
    - Capture form: each mark button's pressed state after one and two presses; the form's visibility and remarks placeholder per mark; the capture size warning shown, hidden, and dropped when the form folds before the answer; the saved capture's mark, remarks, and screenshot, including a failed screenshot; remarks cleared after a save.
    - Status text: a range error kept against a later message with no source; a message cleared only by its own source; a text cleared only while it shows.
    - Bound tab: a message from another tab or with no tab ID ignored; a sidebar with no tabs interface still runs its redraw read.
    - The rest: sample formatting at its decimal threshold; the top band's offset; drawing the controls from settings; the flash's end listener.
  - Docs (`docs:` commit): "fake element" in `docs/vocabulary.md`, under "Working terms".
- **Out of scope:** any change to the sidebar's code; the capture file's rendering, which the capture log piece covers.
- **Acceptance criteria:**
  - `measure --files chrome-extension/sidebar.js` at the branch head catches each of the 96 planted bugs, or the pull request lists it with the reason no test can tell it apart.
  - The extension suite passes.
- **Depends on:** none.
- **Complexity:** M.
- **Dev notes:**
  - The drag handler reads the track's box once at pointer down; set the fake track's width before the press.
  - The size warning's answer arrives through a bus request; hold the answer to test the fold-before-answer order.
  - The bound tab tests extend the existing bound tab section.

### one-fake-element

- **Branch:** `refactor/one-fake-element`
- **Goal:** One fake element builder serves the shared pillbox fake page and the sidebar's fake page.
- **Scope:**
  - Helpers: one fake element builder; both fake pages build their elements with it.
  - Helpers: the 3 inline variants of the pillbox fake page call the shared one.
- **Out of scope:** the cell builders in the helpers, which build table shapes, not controls; any new assertion.
- **Acceptance criteria:**
  - The assertion count holds, and every test passes.
  - `prove` against a `measure` of the branch's base passes.
  - The helpers hold one element builder for fake pages.
- **Depends on:** `pillbox-shared-fake-page`, `sidebar-gap-tests`.
- **Complexity:** S.
- **Dev notes:** the sidebar's gap tests read what the widened sidebar element keeps; the merged builder keeps the same fields under the same names.

## 6. Open Questions

None.

## 7. Out of Scope (Separate Sprint-Stack)

- **Other areas with uncaught planted bugs.** The 2026-11-27 measurement also found the date reader (87), the table adapters (58), the identifier reader (50), and the capture renderer (45).
- **Sidebar tests that cut functions out of the sidebar's source by pattern.** A second way to load the sidebar, but no gap depends on removing it.
- **Other repeated setup.** Outside the pillbox, repeated blocks are 13 to 32 lines each.
- **Assertion trimming.** Stopped by the test-dedup plan's Decisions Log, 2026-11-28.

## Simplicity

1. **Size.** Estimates, not measured:
   - `pillbox-shared-fake-page` removes about 450 to 500 lines: 10 copies of 45 to 77 lines, less the calls that replace them.
   - `sidebar-gap-tests` adds about 10 to 15 lines to the sidebar's fake element and about 300 to 600 lines of tests (a guess), for the requirement that the sidebar's tests catch its planted bugs.
   - `one-fake-element` removes about 150 to 250 lines: the helpers' 3 variants and one of the two element builders.
   - Net: the test pieces hold steady or shrink slightly, with one fake element builder instead of fifteen copies and 96 gaps addressed.
2. **Duplicates.** The 10 pillbox copies merge in sprint 1, ahead of any new test. The two element builders merge in sprint 3, after the gap tests, so the two first sprints run side by side; section 3.1 holds the reason.
3. **Removals.** None left: the five-sprint draft's step that changed how the sidebar tests load the sidebar is out, and the gap tests are one sprint.
4. **Orphans.** The 10 copies, the 3 variants, and one element builder go away in the sprints that replace them.
5. **Bounds.**
   - **Proof time.** `prove` reruns every caught planted bug of the whole suite, about 2,060 at the last full measurement. Estimate: 30 to 40 minutes with 7 workers, about 70 minutes with 3. It runs in sprints 1 and 3.
   - **Sidebar measurement.** 269 planted bugs, 519 seconds with 3 workers, measured on 2026-12-01. It runs in sprint 2.
   - The script's own time cap per planted bug and its 10,000 planted bug cap apply. Nothing else waits, retries, or walks page content.
6. **Current behavior.** Checked on `main` at f60e281 on 2026-12-01:
   - the line breakdown, by parsing every test piece;
   - the 10 pillbox copies and 3 helper variants, by search, with their line spans;
   - that the pillbox piece never calls the shared fake page and other pieces do, by search;
   - that the shared fake page's body records no children, by reading it;
   - the sidebar fake page's element builder, by reading it;
   - the 96 uncaught planted bugs, by `measure --files chrome-extension/sidebar.js`, grouped by function;
   - the assertion count and that every suite passes, by running them.

## Verification

- **Every sprint** runs the test command and the gate command.
- **`pillbox-shared-fake-page` and `one-fake-element`** also run `prove`.
- **`sidebar-gap-tests`** also runs `measure --files chrome-extension/sidebar.js`.
- **Reviews:** each pull request gets an independent code-reviewer pass before merge.
- **No manual test on the test page:** no sprint changes what a user sees.

## Decisions Log

- 2026-12-01: Initial draft generated by the sprint-plan skill, with five sprints.
- 2026-12-01: The product manager chose three sprints before merge. The draft merged the element builders first and put every sidebar sprint behind that merge; it also changed how the sidebar tests load the sidebar and split the gap tests three ways. This version widens each existing fake page, writes the gap tests in one sprint, and merges the builders last.
