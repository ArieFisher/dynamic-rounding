# Sprint Plan: One fake element for the extension tests, and the sidebar's test gaps

**Status:** PROPOSED
**Created:** 2026-12-01
**Base branch:** main (f60e281)
**Slug:** test-setup-and-sidebar-gaps

## Context

Two problems in the extension suite, measured on `main` at f60e281 on 2026-12-01.

**The tests repeat their setup, not their assertions.** The test-dedup plan trimmed assertions and stopped after two sample passes, because the whole trim was estimated at 2 to 3% of test lines (its Decisions Log, 2026-11-28). The assertions are not where the lines are. Of the 30,234 lines in the extension's test pieces, 6,011 (20%) are assertion calls, 5,132 (17%) are comments, 3,000 (10%) are blank, and 15,800 (52%) are setup: the fake tables and fake pages the product code runs against. A copy detector finds 2,731 lines (9%) that repeat another block of 30 or more tokens. Most of them are one piece of setup: the fake page the table pillbox builds its button in. The pillbox tests copy it 10 times, and the helpers hold 4 more variants. A shared version already exists in the helpers, and other test pieces call it about 70 times, but the pillbox tests never use it.

**The sidebar's tests miss a third of its planted bugs.** 96 of the sidebar's 269 planted bugs go uncaught. By area:

| Area | Not caught | Functions |
| --- | ---: | --- |
| Lens control | 36 | dragging a thumb (10 of 10), moving a thumb to a stop (9 of 15), arrow keys on a thumb (8), coupling and recoupling the thumbs (5), the nearest stop and the stop at an index (3), the starting coupled value (1) |
| Capture form | 30 | the capture size warning (10 of 10), the three mark buttons' pressed state and the form's visibility (9), assembling and saving the capture (7), the screenshot (4) |
| Status text | 13 | which message the sidebar's status text keeps when a range error and a settings write answer race |
| Bound tab | 9 | resolving the bound tab and filtering messages from other tabs |
| Lens preview and the rest | 8 | sample formatting thresholds (5), drawing the controls from settings (2), the sidebar flash (1) |

The cause is in the setup. The tests load the whole sidebar into a fake page whose elements discard what the sidebar writes: setting an attribute does nothing, reading one returns nothing, appending a child does nothing, and every element measures zero by zero. A test cannot see a pressed mark button, a revealed warning, or a thumb's position, and a drag divides by a zero track width. Other sidebar tests avoid the problem a second way: they cut single functions out of the sidebar's source text with patterns and run them alone.

Outcome: one fake element and one fake page for every test that needs page elements to keep what the product code writes, then sidebar tests that catch the 96 planted bugs, driven the way a user drives the sidebar.

Term used below, added to `docs/vocabulary.md` in sprint `one-fake-element`:
- **Fake element.** An object a test piece builds in place of a page element. It keeps the attributes, classes, children, listeners, dataset values, and box size that the product code writes, so a test can read them back.

## 1. Repo Survey

- **Languages.** JavaScript for the extension, the Sheets library, and the Claude Code plugin; Python for `python/`. No package file at the repository root; every script runs on Node alone.
- **The extension suite.** The runner joins the test pieces in order-list order and runs them as one script, the joined suite. `eq` is the one assertion function. 2,987 `eq` call sites give 4,568 assertions at run time. Every suite passed on f60e281.
- **The planted bug script** (`scripts/planted-bugs.js`) measures which planted bugs each assertion catches, sorts assertions, and proves that a branch changing only test pieces keeps every caught planted bug caught. `measure --files` restricts planted bugs to named product files.
- **The table pillbox's fake page.** `withTablePillboxDocumentMock` in the helpers replaces `document.createElement`, `document.body`, and the window scroll values, and restores them. The controller, detection, and table registration pieces call it. The pillbox piece builds its own copy inline in 10 tests; the helpers hold 4 more inline variants.
- **The sidebar's fake page.** `makeIssue251SidebarHarness` in the helpers loads the sidebar's whole source against fake elements. The sidebar piece calls it at 15 sites. Its element builder records listeners and classes; its `setAttribute`, `getAttribute`, and `appendChild` keep nothing, and `getBoundingClientRect` returns zeros.
- **Pattern extraction.** The sidebar piece cuts `formatSample`, the lens preview functions, `snap`, `stopPosition`, and `createBoundTab` out of the sidebar's source with patterns. `createBoundTab` takes its tabs interface and event bus as parameters on purpose, so it runs with stand-ins and no page elements; the comment above it states the reason.

## 2. Repo Conventions

- **Version files.** `chrome-extension/manifest.json`, `claude-code-plugin/.claude-plugin/plugin.json`, `js/src/entry.js` (its `[VERSION]` line), `python/pyproject.toml`. `scripts/bump-versions.py` holds the table.
- **Version-bump workflow.** Detected at `.github/workflows/bump-version.yml`. Sprint branches never touch version files.
- **Test command.** `node chrome-extension/tests.js && (cd js && node tests.js) && node js/doc-tests.js && node claude-code-plugin/tests.js && node scripts/build-sheets.js --check`
- **Gate command.** `scripts/check-files.sh --staged && scripts/check-vocab.sh --staged`
- **Build command.** `node scripts/build-sheets.js`; no sprint here changes a shared library file.
- **Branch naming.** `refactor/` for setup changes with no change to what the suite checks; `fix/` for the sidebar gap tests, as `fix/tests-that-catch-nothing` did in the test-dedup plan.
- **Dependent policy.** `after-merge`. CI runs only on pull requests based on `main`.
- **Commit convention.** Conventional Commits.
- **PR rules.** `AGENTS.md`, "Text on GitHub".

## 3. Design

### 3.1 One fake element, built in the helpers

**What.** One fake element builder in the helpers. It keeps attributes, classes, children (with `parentElement` set), listeners with a dispatch, dataset values, style, text, `hidden`, and a box size a test can set. One fake page builds on it: `withTablePillboxDocumentMock` widens to return its fake elements, and the sidebar's fake page builds its elements from the same builder.

**Why.** Fourteen copies of one setup drift apart silently, and each change to how the pillbox uses the page means fourteen edits (AGENTS.md "Group like concepts into a single location"). The sidebar's gaps need an element that keeps what the sidebar writes, which is the same element the pillbox rig already builds (AGENTS.md "Collapse a path before opening a second one").

**Alternatives.** A real browser page in the suite would remove the fake elements altogether, but it needs an install the repository avoids, and the suite would no longer run on Node alone. Fixing the sidebar's element builder alone would leave the fourteen pillbox copies and add a fifteenth variant.

**Implications.** The fake element covers only what the product code reads and writes today. The cell builders in the helpers (`makeMockCell`, `makeGridCell`, and the others) build table shapes, not controls, and stay as they are.

### 3.2 The sidebar loads one way

**What.** Sidebar tests that cut functions out by pattern load the whole sidebar through its fake page and read results from its fake elements. `createBoundTab` keeps its extraction, for the reason its comment states.

**Why.** Two ways to load one file is a second path. A pattern that stops matching after a harmless edit fails the suite, and a function run alone skips the module-level state it shares, such as whether the thumbs are coupled.

### 3.3 Gap tests drive the sidebar the way a user does

**What.** Each gap test sends what a user or the page sends — a pointer down, move, and up on a thumb; an arrow key; a click on a mark button; a bus message from the bound tab — and checks what the user sees or what the sidebar sends: a thumb's position, a button's pressed state, the warning's text and visibility, the status text, a settings write or state pull. No test reads the sidebar's internal variables.

**Why.** A test of what the user sees survives a rewrite of how the sidebar gets there.

### 3.4 The planted bug script measures each gap sprint

**What.** Each gap sprint runs `measure --files chrome-extension/sidebar.js` at its branch head and reports, for each planted bug in its area, whether it is now caught. A planted bug that no test can tell apart from the original code is listed in the pull request with the reason.

**Why.** The script found the gaps; the same script shows they closed. A sidebar measurement took 519 seconds with 3 workers on 2026-12-01.

## 4. Sprint List & Dependency Graph

### Sprint List

| Wave | Sprint | Goal | Depends on |
| --- | --- | --- | --- |
| 1 | `one-fake-element` | One fake element and one fake page replace the pillbox copies and the sidebar's element builder. | none |
| 2 | `sidebar-one-load` | Sidebar tests load the whole sidebar, not functions cut out by pattern. | `one-fake-element` |
| 2 | `sidebar-lens-control-tests` | Tests catch the lens control's 36 planted bugs. | `one-fake-element` |
| 2 | `sidebar-capture-form-tests` | Tests catch the capture form's 30 planted bugs. | `one-fake-element` |
| 3 | `sidebar-status-and-rest-tests` | Tests catch the status text, bound tab, lens preview, and remaining planted bugs (30). | `sidebar-one-load` |

**Why this order.** Every gap test needs a fake element that keeps attributes and size, so the gap sprints wait on `one-fake-element`. The lens preview's gaps sit in functions that `sidebar-one-load` moves, so the last sprint waits on it. The lens control and capture form sprints touch different sidebar sections and run side by side.

**No spike.** The risk is that the fourteen copies differ in a way a test depends on. The proof in `one-fake-element` finds any lost catch, and the suite finds any broken test, so the sprint itself answers the question.

### Dependency Graph

```mermaid
flowchart TD
    base[main]
    s1["one-fake-element<br/>one fake element and fake page"]
    s2["sidebar-one-load<br/>load the whole sidebar"]
    s3["sidebar-lens-control-tests<br/>36 planted bugs"]
    s4["sidebar-capture-form-tests<br/>30 planted bugs"]
    s5["sidebar-status-and-rest-tests<br/>30 planted bugs"]
    base --> s1
    s1 --> s2
    s1 --> s3
    s1 --> s4
    s2 --> s5
```

## 5. Sprint Definitions

### one-fake-element

- **Branch:** `refactor/one-fake-element`
- **Goal:** One fake element builder and one fake page serve the pillbox tests, the helpers' variants, and the sidebar's fake page.
- **Scope:**
  - Helpers: the fake element builder in section 3.1. `withTablePillboxDocumentMock` builds its elements with it and hands them to the test.
  - Pillbox piece: the 10 inline copies call `withTablePillboxDocumentMock`.
  - Helpers: the 4 inline variants of the same setup call it, or are removed where a caller can call it directly.
  - Sidebar's fake page: its element builder is replaced by the fake element builder.
  - Docs (`docs:` commit): "fake element" in `docs/vocabulary.md`, under "Working terms".
- **Out of scope:** any new assertion; any change to what an existing assertion checks; the cell builders.
- **Acceptance criteria:**
  - The extension suite reports 4,568 assertions, all passing.
  - `prove` against a `measure` of f60e281, or of the branch's base if `main` has moved, passes: every caught planted bug is still caught.
  - No test piece builds its own `document.createElement` replacement for the pillbox's button.
- **Depends on:** none.
- **Complexity:** M.
- **Dev notes:**
  - A pillbox copy that sets a flag the shared rig does not, such as `tablePillboxStyleInjected`, keeps that line beside its call.
  - The copy detector used for the Context section: `jscpd --min-tokens 30 --min-lines 4` over the test pieces. Rerun it after the change; the pillbox piece's repeated lines should fall from about 2,100 to a few hundred.

### sidebar-one-load

- **Branch:** `refactor/sidebar-one-load`
- **Goal:** Sidebar tests of `formatSample`, the lens preview, `snap`, and `stopPosition` load the whole sidebar through its fake page.
- **Scope:** the sidebar piece's pattern-extraction tests other than `createBoundTab`. Each keeps its assertions and reads the results from fake elements or from the functions the loaded sidebar defines.
- **Out of scope:** `createBoundTab`'s extraction; code-text checks that read the sidebar's source on purpose, such as the check that no sidebar-open name exists.
- **Acceptance criteria:**
  - No sidebar test cuts a function out of the sidebar's source by pattern, except `createBoundTab` and code-text checks.
  - The assertion count holds, and `prove` passes as in `one-fake-element`.
- **Depends on:** `one-fake-element`.
- **Complexity:** S.
- **Dev notes:** none.

### sidebar-lens-control-tests

- **Branch:** `fix/sidebar-lens-control-tests`
- **Goal:** Tests catch the lens control's 36 uncaught planted bugs.
- **Scope:** new tests in the sidebar piece, beside the existing lens control keyboard tests: dragging either thumb across stops on a track with a set width; dragging past either end; a drag of the other thumb uncoupling the thumbs and a drag back to the top thumb's stop recoupling them; arrow keys in all four directions and at both ends; a key that is not an arrow; a press on a thumb already at the target stop sending no settings write.
- **Out of scope:** any change to the sidebar's code.
- **Acceptance criteria:**
  - `measure --files chrome-extension/sidebar.js` at the branch head catches each lens control planted bug, or the pull request lists it with the reason no test can tell it apart.
  - The extension suite passes.
- **Depends on:** `one-fake-element`.
- **Complexity:** M.
- **Dev notes:** the drag handler reads the track's box once at pointer down; set the fake track's width before the press.

### sidebar-capture-form-tests

- **Branch:** `fix/sidebar-capture-form-tests`
- **Goal:** Tests catch the capture form's 30 uncaught planted bugs.
- **Scope:** new tests in the sidebar piece's capture section: each mark button's pressed state after a press and a second press; the form's visibility and the remarks placeholder per mark; the capture size warning shown for a large answer, hidden for a small one, hidden on no answer, and dropped when the form folds before the answer arrives; the assembled capture's mark, remarks, and screenshot, including a failed screenshot; the remarks cleared after a completed save.
- **Out of scope:** any change to the sidebar's code; the capture file's rendering, which the capture log piece covers.
- **Acceptance criteria:** as `sidebar-lens-control-tests`, for the capture form's planted bugs.
- **Depends on:** `one-fake-element`.
- **Complexity:** M.
- **Dev notes:** the size warning's answer arrives through a bus request; hold the answer to test the fold-before-answer order.

### sidebar-status-and-rest-tests

- **Branch:** `fix/sidebar-status-and-rest-tests`
- **Goal:** Tests catch the 30 uncaught planted bugs in the status text, the bound tab, the lens preview, drawing the controls, and the sidebar flash.
- **Scope:** new tests in the sidebar piece:
  - Status text: a range error held against a later settings-write message; the range error cleared only by its own source; a message cleared only while it shows.
  - Bound tab: a message from another tab ignored; a message with no tab ID ignored; a sidebar with no tabs interface still running its redraw read.
  - Lens preview: sample formatting at and around its decimal threshold; the top band's offset applied.
  - Drawing the controls from settings, and the sidebar flash's end listener, which runs once per flash.
- **Out of scope:** any change to the sidebar's code.
- **Acceptance criteria:** as `sidebar-lens-control-tests`, for these planted bugs.
- **Depends on:** `sidebar-one-load`.
- **Complexity:** M.
- **Dev notes:** the bound tab tests extend the existing bound tab section, which runs `createBoundTab` with stand-ins.

## 6. Open Questions

None.

## 7. Out of Scope (Separate Sprint-Stack)

- **Other areas with uncaught planted bugs.** The 2026-11-27 measurement also found the date reader (87), the table adapters (58), the identifier reader (50), and the capture renderer (45). Each could follow this plan's gap-sprint pattern once the sidebar sprints show what one costs.
- **Other repeated setup.** Outside the pillbox, repeated blocks are 13 to 32 lines each, spread across the pieces. Not worth a sprint on their own.
- **Assertion trimming.** Stopped by the test-dedup plan's Decisions Log, 2026-11-28.

## Simplicity

1. **Size.** Estimates, not measured:
   - `one-fake-element` removes about 500 to 700 test lines: 10 pillbox copies of 45 to 77 lines, 4 helper variants of 43 to 69 lines, and the sidebar's element builder. It adds one fake element builder of about 60 to 80 lines.
   - `sidebar-one-load` removes the pattern-extraction setup, about 50 to 150 lines (a guess).
   - The three gap sprints add tests, about 300 to 600 lines in all (a guess), for the requirement that the sidebar's tests catch its planted bugs.
   - Net: the test pieces shrink slightly or hold steady, with one fake element in place of fifteen and 96 gaps addressed.
2. **Duplicates.** The 14 copies of the pillbox's fake page and the sidebar's separate element builder; `one-fake-element` merges them before any gap test is written, in its own `refactor/` pull request. The sidebar's two ways of loading its code; `sidebar-one-load` merges them, also as `refactor/`.
3. **Removals.** `sidebar-one-load` serves trimming, not the gaps; the lens preview's 5 gaps could be tested through pattern extraction instead. It stays because it removes a second path, and it is separable: dropping it makes `sidebar-status-and-rest-tests` depend on `one-fake-element` alone.
4. **Orphans.** The helpers' 4 inline variants and the sidebar's element builder go away in `one-fake-element`. `sidebar-one-load` removes the extraction patterns it replaces.
5. **Bounds.**
   - **Proof time.** `prove` reruns every caught planted bug of the whole suite, about 2,060 at the last full measurement. Estimate: 30 to 40 minutes with 7 workers, about 70 minutes with 3. The script's own time cap per planted bug and its 10,000 planted bug cap apply.
   - **Sidebar measurement.** 269 planted bugs, 519 seconds with 3 workers, measured on 2026-12-01.
   - **Uncaught planted bugs a gap sprint cannot reach.** Listed in the pull request, never left as an open count. If a sprint's list exceeds a quarter of its area's planted bugs, it stops and reports, because the fake element is then missing something the sidebar uses.
   - Nothing else waits, retries, or walks page content.
6. **Current behavior.** Checked on `main` at f60e281 on 2026-12-01:
   - the line breakdown, by parsing every test piece;
   - the repeated lines, with the copy detector;
   - the 10 pillbox copies and 4 helper variants, by search, with their line spans;
   - that the pillbox piece never calls `withTablePillboxDocumentMock` and the controller, detection, and table registration pieces do, by search;
   - the sidebar fake page's element builder, by reading it;
   - the pattern-extraction tests, by search;
   - the 96 uncaught planted bugs and their functions, by `measure --files chrome-extension/sidebar.js` and grouping the result by function;
   - the assertion count and that every suite passes, by running them.

## Verification

- **Every sprint** runs the test command and the gate command.
- **`one-fake-element` and `sidebar-one-load`** also run `prove`.
- **The gap sprints** also run `measure --files chrome-extension/sidebar.js`.
- **Reviews:** each pull request gets an independent code-reviewer pass before merge.
- **No manual test on the test page:** no sprint changes what a user sees.

## Decisions Log

- 2026-12-01: Initial draft generated by the sprint-plan skill.
