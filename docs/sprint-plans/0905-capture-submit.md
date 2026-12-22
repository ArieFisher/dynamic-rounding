# Sprint Plan: Capture submit

**Status:** SUPERSEDED for the sprints not yet built by `docs/sprint-plans/0945-capture-submit-rest/` (2026-12-04). Sprints `placement-record` and `menu-submit` merged under this plan.
**Created:** 2026-12-02
**Base branch:** main (d1eca8a)
**Slug:** capture-submit

## Context

A table pillbox sometimes sits in the wrong place, or is absent where a table shows. Today the product manager saves a capture from the sidebar, moves the file by hand to an agent session, and manages that session. This plan removes the hand steps on the extension's side: the extension sends a redacted capture to a private inbox, on one right-click gesture and on its own when a placement check fails.

The product manager set these requirements on 2026-12-02:

- No page content leaves the browser. On a mail page, no mail text.
- Nothing a page writes can reach the agent that later reads the captures as an instruction.
- A submit is unobtrusive, and automatic when the code detects a fault.
- The feature is on for the product manager's own browser and off for every other user, with no control in the user interface.
- Captures collect, and one job a day reads them. That job, its plans, and their review are out of this plan (section 7).

## 1. Repo Survey

**Status:** describes `main` at d1eca8a, before sprint `placement-record`. That sprint merged in ArieFisher/dynamic-rounding#909, so the capture now holds placement data and `CAPTURE_FORMAT` is 13. Sprint `menu-submit` merged in ArieFisher/dynamic-rounding#917 without the inbox sink, so at feedback mode 1 or 2 the right-click menu holds a third item, and the event bus holds `request:redactedCapture`.

**Languages and shape.** The extension is plain browser JavaScript under Manifest V3 with no build step. The manifest lists the content scripts in load order, and every file declares globals into one shared scope. Three contexts run: the content script, the sidebar, and the service worker. `docs/design.md` holds the rules; `docs/vocabulary.md` holds the terms.

**Tests.** `node chrome-extension/tests.js` joins the test pieces and runs them as one script. Baseline on `main` at d1eca8a, run for this plan: 5,738 passing, 0 failing.

**The code as it stands**, read on `main` at d1eca8a for this plan:

- **Permissions.** The manifest holds `contextMenus`, `activeTab`, `scripting`, and `sidePanel`. It holds no storage permission and no host permission, and no file under `chrome-extension/` calls `fetch` to a remote address. The manifest lists no web-accessible resource.
- **Distribution.** `MAINTAINERS.md`: the extension is loaded unpacked from the repository, and there is no store listing.
- **The capture.** `collectCaptureState` in `lib/dr-capture/state.js` serializes every registered table: kind, table settings, max magnitude, row and column counts, and each cell's row, grid column, role, displayed text, original, and marker flag. It adds the detection settings, the error state, and the fixture seed, which is the active table's markup verbatim. `buildCaptureStateResponse` in `content.js` adds the page's address and title, the lens preview samples, and the content script's log rows. `CAPTURE_FORMAT` is 12.
- **The capture holds no geometry.** No field records where a table pillbox sits, where its table sits, or which boxes cut it off.
- **Finish.** The sidebar sends the state pull, takes the screenshot, adds the mark, the remarks, and the sidebar snapshot, and saves one HTML file through an anchor. A capture needs the sidebar open.
- **Table pillbox placement.** `positionTablePillbox` in `table-pillbox-view.js` places the button in the page body at the table's top-right corner, in page coordinates. It hides the button when the table's box is empty, when the table's style is hidden, or when `isTablePillboxSpotClipped` finds the spot outside a box that cuts off its content, walking at most `TABLE_PILLBOX_CLIP_WALK_CAP` (100) ancestors.
- **When the view positions.** Four triggers call the positioning: a timer 150 milliseconds after the button is created, a resize observer on the table, any scroll event (capture phase), and a window resize. No other code calls it. A table that moves without changing size, with no scroll and no window resize, triggers none of the four. This is a reading of the code; no browser run for this plan reproduced a misplaced table pillbox.
- **The right-click menu.** The service worker creates two items on install. A click on either publishes `intent:menuClicked` with an empty payload to the clicked tab, and the content script toggles the table under the last right-click. The right-click itself already activates that table.
- **The event bus.** `request()` sends to one tab only, and every responder returns its answer synchronously. A publish on the `extension-pages` route reaches the service worker and the open sidebar. The bus passes the sender's tab ID beside the payload.
- **The log buffer.** Per `docs/vocabulary.md`, a log row's values come from the extension's own state and hold no page text. The log buffer never holds an uncaught exception.
- **The service worker holds no state** (`docs/design.md`).
- **Capture content and this repository.** `AGENTS.md`: this repository is public, a raw capture never enters it, and a regression fixture is a minimized synthetic copy.

## 2. Repo Conventions

- **Version files.** `chrome-extension/manifest.json`, `claude-code-plugin/.claude-plugin/plugin.json`, `js/src/entry.js` (its `[VERSION]` line), `python/pyproject.toml`. `scripts/bump-versions.py` holds the table.
- **Version-bump workflow.** Detected at `.github/workflows/bump-version.yml`. Sprint branches never touch version files.
- **Test command.** `node chrome-extension/tests.js && (cd js && node tests.js) && node js/doc-tests.js && node claude-code-plugin/tests.js && node scripts/build-sheets.js --check`
- **Gate command.** `scripts/check-files.sh --staged && scripts/check-vocab.sh --staged`
- **Build command.** `node scripts/build-sheets.js`. No sprint here changes a shared library file: every new file sits in the capture package, the application files, or the service worker.
- **Branch naming.** `feature/` plus the sprint label.
- **Dependent policy.** `after-merge`. CI runs only on pull requests based on `main`.
- **Commit convention.** Conventional Commits. A vocabulary change lands as its own `docs:` commit on the sprint branch.
- **PR template.** None. `AGENTS.md`, "Text on GitHub", holds the pull request rules.
- **Manual test page.** Each sprint names its section of `docs/test-pages/test-tables-1.html` in the pull request, and adds a section for a layout the page lacks.

## 3. Design

### 3.1 One capture, two destinations

The capture state stays the one record of a page. Finish writes it to a file, as today. A submit sends a **redacted capture**: a copy of the same capture state, built by one function, with every field outside a fixed list left out and every text field redacted.

- **Why one record:** a second collector would drift from the first (`AGENTS.md`, "Collapse a path before opening a second one"). A field the capture gains reaches the file at once and reaches the redacted capture when the list gains it.
- **Alternative considered:** a separate, smaller record built for submits alone. Rejected: two serializers of one registry.
- **Principle:** simple components; minimize design-time coupling.

### 3.2 Redaction by construction

One list, the **redaction shape**, holds every field a redacted capture can hold, each with one kind: number, boolean, one of a fixed set of words, a host, or redacted text. The redaction function builds a new object from that list. A field the list does not hold never leaves the content script.

**Redacted text** replaces each character by its class: a letter of any script becomes `A` or `a` by its case, a digit becomes `1`, the characters `. , - + ( ) % / : $` and the space stay, and every other character becomes `#`. The function cuts text longer than 80 characters to 80, and the field holds the full length beside it.

- **Why this removes both risks:** redacted text keeps a cell's length and shape, which layout depends on, and holds no word. A string built from that alphabet cannot state a private fact and cannot state an instruction. Every other field is a number, a boolean, a word from the extension's own code, or a host.
- **Left out entirely:** the remarks, the page title, the address past its host, the screenshot record, the verbatim fixture seed, the text and stack trace of each log row, the message of a serialization error, the status line, and the range expression.
- **One definition, two readers.** The redaction shape is machine-readable. The redaction function reads it, and the inbox-side check (section 7) parses the same list from this repository, so the two cannot drift (`AGENTS.md`, "Group like concepts into a single location").
- **Limit, stated plainly:** with every digit `1` and every letter `A`, a redacted capture reproduces a placement fault and a table's shape. It does not reproduce a reading fault, because month names, currency codes, and leading zeros are gone. Open question 3 holds the alternative.
- **Alternative considered:** random invented content. Rejected: two captures of one fault would differ, and invented values read as real ones.

### 3.3 The placement record

Each registered table's entry in the capture state gains a **placement record**: whether the table pillbox shows, and when hidden the reason (`zero-size`, `hidden-style`, `clipped`); the intended spot; the box the browser drew the button in; the table's box; and the chain of boxes around the table, each with its overflow values, its position value, whether it carries a transform, and its box. The page entry gains the window's size and scroll offset. `CAPTURE_FORMAT` becomes 13.

- **Why in the capture state:** the file capture and the redacted capture both carry it through the one record. A capture saved by hand today shows the fault and holds no number that explains it.
- **One computation.** The positioning and the record read the spot and the clip result from one function, so the record states what the view computed, never a second estimate of it.
- **Bound:** the chain reuses `TABLE_PILLBOX_CLIP_WALK_CAP`.

### 3.4 Feedback mode and the local configuration file

`chrome-extension/config.local.json`, git-ignored, holds three fields: `feedbackMode` (0 off, 1 menu submit, 2 menu submit and placement checks), `inboxRepo`, and `inboxToken`. A missing or unreadable file means mode 0.

- **The service worker alone reads the file**, through a fetch of the extension's own packaged file. The token crosses no context: it appears in no bus message and no log row.
- **The file is never web-accessible.** A page could read a web-accessible file, token included.
- **No control in the user interface, and nothing stored.** The extension still holds no storage permission. The product manager changes the number and reloads the extension; a reload runs the install listener, which creates the menu items again.
- **The service worker stays stateless.** It reads the file on each use, and each use is bounded (3.6).
- **Why a file:** the extension loads unpacked from a checkout, so a file beside the manifest exists on one machine alone. Every other user's checkout holds no file.
- **Alternative considered:** a hidden setting in extension storage. Rejected: it needs the storage permission the design rules out, and a setting a user can reach is a control.

### 3.5 The service worker pulls

The content script never reads the mode. The service worker requests a redacted capture from a tab, over one new request topic on the tab route, and sends the answer to the inbox. Two events start a pull: a click on the new menu item, and a placement fault message from a tab (3.7) while the mode is 2.

- **Why pull:** the bus sends a request only to a tab, and a responder answers synchronously. The content script builds the capture state synchronously today, so the new topic fits both rules with no change to the bus. The mode and the token stay in one context.
- **Alternative considered:** the content script asks the service worker for the mode on each page load. Rejected: it needs a request route the bus does not have, an asynchronous responder, and one message on every page load for every user.
- **Consequence:** open question 2.

### 3.6 The inbox sink

One function in the service worker writes one file to the inbox repository through GitHub's contents interface: `captures/YYYY-MM-DD/HHMMSS-` plus eight random hex characters, `.json`. The body is the redacted capture.

- **No retry, no queue, no wait.** A failed call writes one warn row to the service worker's log buffer. Why: the extension stores nothing, and a lost capture of a fault that recurs arrives on the next occurrence.
- **Bounds:** 3b, item 5.
- **Permissions.** The plan assumes the call succeeds with the manifest unchanged, because GitHub's interface answers cross-origin calls. This is an assumption, not checked for this plan. The `menu-submit` sprint checks it by hand first; a needed host permission goes to the product manager before any code that depends on it.

### 3.7 Menu submit and placement checks

**Menu submit** is a third right-click item, created only when the mode is 1 or 2. A click on it pulls a redacted capture from the clicked tab and does not toggle the table. The capture's subject is the table under the last right-click, which the right-click already made active. On a spot with no registered table, the capture holds the chain of elements above the click target, each with its tag from a fixed list, role, child count, display value, and box, up to the same walk cap.

A **placement check** compares, for one table, what the view intended with what the browser drew. It runs once after each burst of positioning settles. Four checks, each with a fixed code:

| Code | Fails when |
| --- | --- |
| `spot-mismatch` | The button shows, and the centre of its drawn dot sits more than 2 pixels from the intended spot. |
| `covered` | The button shows inside the window, and the element at the dot's centre is neither the button nor a part of it. |
| `hidden-on-visible-spot` | The clip walk hid the button, the spot sits inside the window, and the element at the spot is the table or a part of it. |
| `left-behind` | A button remains in the page for a table that is no longer in the page. |

A failed check publishes one **placement fault** message: the code and the table's index, nothing else. The service worker pulls a redacted capture when the mode is 2 and drops the message otherwise.

- **The list comes from reading the view's code, not from observed faults.** The first weeks of menu submits show which faults occur. A later plan changes the list for a check that never fails or a fault no check covers.
- **A check changes nothing on the page.** Moving a misplaced table pillbox is a fix, and section 7 holds it.
- **Table kinds behave alike.** The view positions both kinds through one function, and each check reads that function's result.

### 3.8 The decisions on record

The product manager's choices from 2026-12-02, which this plan implements:

- A file switch, not a user-interface switch; on for one machine, off elsewhere.
- Captures go straight to a private repository with a token that can write to that repository alone. A relay service comes later, once other users exist.
- Redaction by character class (`A`, `1`), not removal and not random content.
- The host stays in a redacted capture; the rest of the address does not.
- No stored state: a submit is sent at once or lost.

## 3b. Simplicity

1. **Size.** The code grows. Additions, each against its requirement: the placement record and its rendering (evidence for a placement fault); the redaction function and the redaction shape (no page content leaves; no instruction reaches the agent); the local configuration read (on for one machine, no control); one request topic and its responder (the pull); the inbox sink (the hand steps end); one menu item (the manual submit); the redacted seed (a fixture can be rebuilt); the placement checks and one state-change topic (the automatic submit). Nothing comes out.
2. **Duplicates.** The positioning and the placement record would each compute the spot and the clip result. The `placement-record` sprint moves that computation into one function both call, in the same branch. The capture tests build the same fake cell, fake model, and fake adapter four times; a `refactor/` pull request merges them ahead of `menu-submit` (its dev notes hold the step). The file capture and the redacted capture read one capture state. The menu submit and the placement checks share one pull and one sink.
3. **Removals.** The redacted seed can come out and leave placement faults covered; it stays for a table the extension did not register, where the markup is the evidence, and it sits in its own sprint so the stack ships without it. The `left-behind` check can come out if `removeTablePillbox` proves complete; it stays until a capture shows it. A submit from the finish gesture is not added: the menu item covers the manual case with one gesture (open question 4).
4. **Orphans.** None. Each sprint ships a reader for what it adds: the capture renderer reads the placement record; the service worker reads the redacted capture; the redaction shape reads the seed field.
5. **Bounds.**

   | Bound | Value | Reason | At the cap |
   | --- | --- | --- | --- |
   | Chain of boxes in a placement record | 100 (existing constant) | The view already walks this far on every reposition. | Ancestors past the cap are left out, and the record holds `chainCut: true`. |
   | Redacted text length | 80 characters | Layout needs a cell's length; it does not need a paragraph. | Cut, with the full length beside it. |
   | Cells in a redacted capture | 2,000, the subject table alone | An estimate: enough rows to show the table's shape; the row and column counts hold its full size. | The first 2,000 in page order, and `cellsCut: true`. |
   | Elements in a redacted seed | 2,000 | The same estimate as the cells. | The seed is null with the reason. |
   | Characters in a redacted capture | 500,000 | An estimate: one upload stays under one megabyte encoded. | The seed drops first, then the cells; each records its absence. |
   | Redacted capture answers per page | 10 | A page that redraws in a loop cannot fill the inbox. | The responder answers null, and the service worker sends nothing. |
   | Placement checks per table per page | 20 | The same loop. | No further check for that table. |
   | Placement fault messages | One per table and code per page | One capture shows a fault; a second adds nothing. | Not published. |
   | Check delay | The settle delay, `settleDelayMs` | One value for every wait on a burst of page changes. | — |
   | Uploads | One call per pull, no retry | 3.6. | A warn row. |

6. **Current behavior.** Section 1 holds each statement and how it was checked. Two statements are not facts about the code: that a table can move with no reposition trigger firing describes what the code lacks, with no fault reproduced in a browser; and that the upload needs no host permission is an assumption (3.6).

## 4. Sprint List & Dependency Graph

### Sprint List

1. **`placement-record`** — every capture holds where each table pillbox was meant to sit and where the browser drew it. Depends on: none. It stands alone: a capture saved by hand gains the evidence on the day it merges.
2. **`menu-submit`** — with the local configuration file present, one right-click item sends a redacted capture to the inbox. Depends on: `placement-record`, because the redaction shape lists the placement record's fields.
3. **`redacted-seed`** — a redacted capture holds markup rebuilt from an allowlist, for fixtures. Depends on: `menu-submit`.
4. **`placement-checks`** — at mode 2, a failed check sends a redacted capture with no gesture. Depends on: `menu-submit`, for the pull and the sink.

Sprints 3 and 4 are independent of each other. The chain from 1 to 2 is a code dependency. The order also puts real captures of real faults, from sprint 2, ahead of the sprint that fixes the list of checks.

### Dependency Graph

```mermaid
flowchart TD
    base[main]
    s1["placement-record<br/>The capture holds table pillbox geometry"]
    s2["menu-submit<br/>One menu item sends a redacted capture"]
    s3["redacted-seed<br/>Markup rebuilt from an allowlist"]
    s4["placement-checks<br/>A failed check sends a capture"]
    base --> s1
    s1 --> s2
    s2 --> s3
    s2 --> s4
```

## 5. Sprint Definitions

### placement-record

**Status:** done, merged in ArieFisher/dynamic-rounding#909.

- **Branch:** `feature/placement-record`
- **Goal:** Every capture holds, for each registered table, the placement record of 3.3.
- **Scope:**
  - `chrome-extension/table-pillbox-view.js`: one function that computes the spot and the clip result, called by the positioning and by a new read that returns the placement record.
  - `chrome-extension/lib/dr-capture/state.js`: the placement record on each table entry, read through the deps object like the table adapter; `CAPTURE_FORMAT` 13 and its format note.
  - `chrome-extension/content.js`: the window's size and scroll offset on the page entry.
  - `chrome-extension/lib/dr-capture/render.js`: the placement record in the capture file.
  - Tests in the capture and table pillbox test pieces.
  - Living documents: the capture state entry and a placement record entry in `docs/vocabulary.md`; "Errors and the capture" in `docs/design.md`; the capture paragraph in `chrome-extension/README.md`; a section of the manual test page.
- **Out of scope:** where the table pillbox sits and when the view positions it; redaction; any network call.
- **Acceptance criteria:**
  - A capture of a page with two registered tables holds a placement record for each, with every field of 3.3.
  - A test that changes the spot rule changes the drawn position and the record together.
  - The same layout drawn as a native table and as a grid gives the same record (a comparison test).
  - A table whose record read throws serializes with a null record and a warn row, and the other tables serialize.
  - The capture file shows the record, and the format pins read 13.
  - The living documents state the rule; the test command and the gate command pass.
- **Depends on:** none.
- **Complexity:** M.
- **Dev notes:**
  - The shared function must add no style read to the scroll path. The position value and the transform flag are read by the record alone, at capture time.
  - An absence is null, never a rebuilt value.
  - Manual test: save a capture on a section whose table sits inside a page area, and read the record. Add that section when the page holds none.

### menu-submit

**Status:** partly done, merged in ArieFisher/dynamic-rounding#917 without the inbox sink. The sink is built once the upload hand check (section 8) passes.

- **Branch:** `feature/menu-submit`
- **Goal:** With feedback mode 1 or 2, one right-click item sends a redacted capture of the table under the pointer to the inbox; with no local configuration file, the extension shows no item and sends nothing.
- **Scope:**
  - `.gitignore`: `chrome-extension/config.local.json`.
  - `chrome-extension/lib/dr-capture/`: the redaction shape, the redacted text function, and the redaction function, in one new file; the package object; the manifest's content script list.
  - `chrome-extension/app/bus.js`: one request topic on the tab route.
  - `chrome-extension/content.js`: the responder, which builds the capture state through `buildCaptureStateResponse`, redacts it, and answers; the per-page answer cap; the chain of elements for a spot with no registered table.
  - `chrome-extension/background.js`: the local configuration read; the third menu item; the pull on its click; the inbox sink.
  - Tests: a new test piece for redaction; the bus and controller pieces.
  - Living documents: entries in `docs/vocabulary.md` for feedback mode, local configuration file, redaction shape, redacted text, redacted capture, inbox, submit, and menu submit; a "Feedback mode" section in `docs/design.md`, each rule with its reason; setup steps in `chrome-extension/README.md`, in the form of the bump workflow token steps in `MAINTAINERS.md`.
- **Out of scope:** placement checks; the redacted seed; the sidebar and the finish gesture; anything on the inbox side; stored state; a control in the user interface.
- **Acceptance criteria:**
  - With no local configuration file, the service worker creates two menu items and makes no network call, shown by a test whose fetch stand-in fails on any remote call.
  - With mode 1, a click on the third item sends one call to the inbox repository's path with the redacted capture as its body, and the table's on/off value does not change.
  - A redacted capture holds only fields the redaction shape lists: a test adds a field to the capture state, and the field is absent.
  - Every text value in a redacted capture matches `^[Aa1# .,\-+()%/:$]*$`, on page text holding letters of several scripts, digits, and symbols.
  - Each item 3.2 lists as left out is absent.
  - The token appears in no bus message and no log row.
  - The eleventh request on one page answers null, and no call follows. A capture above the character cap drops its cells and records the absence.
  - A failed call writes one warn row and sends nothing more.
  - A right-click on a spot with no registered table gives a capture with a null subject and the chain of elements.
  - The same values drawn as a native table and as a grid give the same redacted capture (a comparison test).
  - By hand, against a real private repository: the upload succeeds with the manifest's permissions unchanged.
  - The living documents state each rule; the test command and the gate command pass.
- **Depends on:** `placement-record`.
- **Complexity:** L.
- **Dev notes:**
  - Check the upload by hand before writing the sink, with the steps in section 8. If Chrome blocks the call, stop and put the host permission to the product manager.
  - Never list the local configuration file under `web_accessible_resources`. Put the reason in a guard comment beside the read.
  - Constants, in the redaction file: `REDACTED_TEXT_LIMIT`, `REDACTED_CELL_CAP`, `REDACTED_CAPTURE_CHAR_CAP`. In `content.js`: `REDACTED_CAPTURE_ANSWERS_PER_PAGE`.
  - The redaction shape is data, in a form a script outside the extension can parse without running extension code.
  - The service worker reads the file on each click and holds no copy between events.
  - Follow "Public repository, security disclosure" in `AGENTS.md` for every text this sprint writes.
  - Before this sprint, merge the duplicated capture test helpers in a behavior-preserving `refactor/capture-test-helpers` pull request, so the existing suite proves the merge. `chrome-extension/tests/capture-log-tests.js` builds the same three stand-ins four times, in the capture state serializer tests, the marker flag tests, the detection settings tests, and the placement record tests: a cell with a marker class, a fake application model, and a fake table adapter. Move one of each into `chrome-extension/tests/helpers.js`, with options for what the copies vary (the tables, the active table, the originals, the settings, the max magnitudes), and call it from all four places. The fake cell reads `SIMPLIFIED_CLASS`, not the class name written out. This sprint's redaction tests then use the same helpers.
  - The item's title: "Submit snapshot" (open question 1, decided 2026-12-02).

### redacted-seed

- **Branch:** `feature/redacted-seed`
- **Goal:** A redacted capture holds a redacted seed: the subject's markup rebuilt from an allowlist, every text redacted, so a synthetic regression fixture can be built from it.
- **Scope:**
  - The redaction file: a bounded walk that builds markup from a fixed list of tag names (any other tag becomes one placeholder tag), a fixed list of attributes (`role`, `colspan`, `rowspan`, `scope`, `aria-colspan`, `aria-rowspan`, `aria-hidden`, `hidden`), the extension's own marker classes, the vendor grid classes the detection settings list, and redacted text. The redaction shape gains the field.
  - For a spot with no registered table: the subject is the nearest element above the click target that is a native table or carries a grid or table role, within the walk cap; with none, the seed is null.
  - Tests in the redaction test piece. Living documents: a redacted seed entry in `docs/vocabulary.md`; the "Feedback mode" section of `docs/design.md`.
- **Out of scope:** the verbatim fixture seed and the file capture; any attribute or class outside the lists.
- **Acceptance criteria:**
  - The walk builds markup and copies none: a test places one marker string in a text, an attribute value, a class name, a tag name, and a comment, and the seed holds it nowhere.
  - Above the element cap the seed is null with the reason.
  - A seed built from a registered native table and from a registered grid, loaded into the suite's fake page, registers as the same table kind with the same row and column counts.
  - The test command and the gate command pass.
- **Depends on:** `menu-submit`.
- **Complexity:** M.
- **Dev notes:**
  - Constant, in the redaction file: `REDACTED_SEED_ELEMENT_CAP`.
  - A table whose only values were month-name dates may fail the data test once redacted (3.2). Record that limit in the vocabulary entry.

### placement-checks

- **Branch:** `feature/placement-checks`
- **Goal:** At feedback mode 2, a failed placement check sends one redacted capture with no gesture.
- **Scope:**
  - `chrome-extension/table-pillbox-view.js`: the four checks of 3.7, each reading the placement record; one check after each burst of positioning settles; the caps.
  - `chrome-extension/app/bus.js`: one state-change topic on the `extension-pages` route for the placement fault.
  - `chrome-extension/background.js`: on a placement fault at mode 2, the same pull and sink as the menu submit, with the code in the request.
  - The redaction shape: the trigger and the code.
  - Tests in the table pillbox and bus test pieces. Living documents: placement check and placement fault entries in `docs/vocabulary.md`; the "Feedback mode" section of `docs/design.md`; a manual test page section for each check that can fail on a static page.
- **Out of scope:** moving or redrawing a table pillbox; a check for a table the extension did not register; uncaught exceptions; any change to detection.
- **Acceptance criteria:**
  - Each code has one layout that fails its check and one that passes, on both table kinds.
  - At mode 0 and mode 1, a placement fault message starts no request and no call.
  - One table publishes one message per code per page, and no check runs past the per-table cap.
  - No check runs on a capture page.
  - A scroll adds one settle wait and no other work.
  - The test command and the gate command pass.
- **Depends on:** `menu-submit`.
- **Complexity:** M.
- **Dev notes:**
  - Constants, in the view: `PLACEMENT_CHECK_TOLERANCE_PX`, `PLACEMENT_CHECKS_PER_TABLE`. The delay reads `settleDelayMs` from the detection settings.
  - The check for the element at a point is valid only inside the window; skip it elsewhere.
  - The placement fault message holds the code and the table's index alone, so it needs no redaction.
  - Spot timing: the placement record reads the spot at capture time, but the drawn box comes from the last reposition. When the table moves between the two, a gap between them can be a defect or only a reposition not yet run, and the record cannot tell which. At each reposition, store the spot the view computed beside the box it drew, on the table's entry in the view, and add it to the placement record as `lastSpot`. The `spot-mismatch` check compares the drawn box against `lastSpot`, so both values come from one moment. The capture-time `spot` stays, as a second reading that shows whether the table moved since the last reposition. The new field raises `CAPTURE_FORMAT` and updates the placement record entry in `docs/vocabulary.md` and the capture file's placement section.

## 6. Open Questions

1. **The menu item's title.** Decided 2026-12-02: "Submit snapshot". The two existing items read "Simplify" and "Simplify and open sidebar".
2. **Placement checks run at every feedback mode.** The content script never reads the mode (3.5), so at mode 0 a check still reads a few boxes per table, capped, and a failed check sends one small message that the service worker drops. Nothing is built and nothing leaves the browser. The alternative gates the checks on the mode and costs a request route the bus lacks plus one message per page load for every user. Recommended: as planned.
3. **Digit redaction.** Every digit becomes `1`, as chosen. Keeping `0` as `0` would keep leading zeros and round numbers, at the cost of showing where zeros sit. It would not restore month names or currency codes. Recommended: `1` for every digit while the goal is placement.
4. **A submit from the finish gesture.** Not planned. It would send a redacted capture each time the product manager saves a file capture, with the mark. Recommended: leave out until the menu item proves insufficient.
5. **Acknowledgment.** A menu submit shows nothing. The right-click already flashes the table. A failed upload shows only in the service worker's log. Recommended: nothing more, as "unobtrusive" was the requirement.

## 7. Out of Scope (Separate Sprint-Stack)

- **The inbox side.** The daily job, its check of each capture against the redaction shape, the grouping of like captures, the planning agent, the review surface, and the hand-off after approval. Recommended home: the private inbox repository, with its own plan. Reason: this repository is public, and a plan built from captures holds hosts and table shapes. Only a fix, with a synthetic fixture, comes back here as a pull request.
- **A fix for placement.** For example, a reposition trigger for a table that moves without changing size. The captures come first, then the fix.
- **A check for a table the extension did not register.** `docs/design.md`, "Detection stays narrow": the menu submit covers this case by gesture.
- **Uncaught exceptions.** The log buffer never holds one, so a submit of one needs its own design.
- **A relay service** between the extension and the inbox, for users other than the product manager. Before any other user turns submits on, the redaction of the page's host is revisited: the redacted capture keeps the host as written.

## 8. Upload hand check

The `menu-submit` sprint writes no sink until this check passes. The check shows whether the extension's service worker can write one file to a private repository through GitHub's contents interface while the manifest holds no host permission. The product manager runs it once, by hand.

**Checked against:** not checked. The session that wrote these steps could not reach docs.github.com or developer.chrome.com. Before running them, confirm the token steps and the request against GitHub's pages on [fine-grained personal access tokens](https://docs.github.com/en/authenticating-with-your-github-account/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) and [creating or updating file contents](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents).

### Set up

1. Create a private repository to serve as the inbox. Create it with a README, so it has a default branch.
2. Create a fine-grained personal access token. In GitHub, open Settings, then Developer settings, then Personal access tokens, then Fine-grained tokens, and generate a new token.
   - Repository access: only the inbox repository.
   - Repository permissions: Contents, read and write. Nothing else.
   - Expiry: a few days. This token exists for the check alone.
   - Copy the token. It goes into the console in step 5 and nowhere else: no file, no chat, no commit.
3. Load the extension unpacked from a checkout of `main`, with the manifest unchanged. If it is already loaded, reload it on `chrome://extensions`.

### Run

4. On `chrome://extensions`, find the DynamicRounding card and open DevTools for its service worker, through the service worker link under "Inspect views". Open the Console tab.
5. Paste the snippet below. Replace `OWNER` and `REPO` with the inbox repository's owner and name, and `PASTE_TOKEN_HERE` with the token, then press Enter.

```js
const token = 'PASTE_TOKEN_HERE';
const owner = 'OWNER';
const repo = 'REPO';
const path = 'captures/hand-check/' + Date.now() + '.json';
const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${path}`, {
  method: 'PUT',
  headers: {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    message: 'Upload hand check',
    content: btoa(JSON.stringify({ check: 'upload', at: new Date().toISOString() })),
  }),
});
console.log(res.status, (await res.json()).content?.path);
```

6. Open the Network tab of the same DevTools window and select the request to `api.github.com`. Note its status and any error the console shows.

### Read the result

| What the console shows | Meaning | Next step |
| --- | --- | --- |
| `201` and a path under `captures/hand-check/`, and the file shows in the repository | The upload works with the manifest unchanged. | Record "upload hand check passed" in the decisions log. Sprint 2 starts. |
| `TypeError: Failed to fetch`, with a console error that names CORS or a blocked request | Chrome blocked the call. | Sprint 2 waits. Sprint 2 needs a host permission for `api.github.com`, and that permission is the product manager's decision. |
| `401` | GitHub did not accept the token: a typing error, or an expired token. | Fix the token and run step 5 again. The result says nothing about Chrome. |
| `403` or `404` | The token lacks Contents write on the inbox repository, or the owner or name is wrong. | Fix the token's repository access or the names, and run step 5 again. The result says nothing about Chrome. |

### Clean up

7. Revoke the token on the Fine-grained tokens page. Sprint 2's local configuration file gets a token of its own.
8. Close the DevTools window. The token stays in its console history until then.
9. Keep the inbox repository if sprint 2 will use it. Delete the `captures/hand-check/` file whenever you like.

## Verification

- **Every sprint** runs the test command and the gate command.
- **`menu-submit`** adds a manual test against a real private repository, with the file present and with it absent.
- **`placement-record` and `placement-checks`** name their manual test page sections in the pull request.
- **Reviews:** each pull request gets an independent code-reviewer pass before merge.

## Decisions Log

- 2026-12-02: Initial draft generated by the sprint-plan skill, from the product manager's requirements and choices of the same day (Context, 3.8).
- 2026-12-02: The repo survey changed three points of the brief the plan started from. The capture already exists as a file with a mark and remarks, so the submit is a second destination for it, not a new record. The content script cannot read the local configuration file safely, so the service worker pulls. This repository is public, so the inbox side moved to section 7.
- 2026-12-02: Open question 1 decided: the menu item's title is "Submit snapshot". Sprint `placement-record` merged in ArieFisher/dynamic-rounding#909.
- 2026-12-02: Added the `refactor/capture-test-helpers` step ahead of `menu-submit`, for the capture test helpers that sprint `placement-record` left duplicated.
- 2026-12-02: Added the spot timing step to sprint `placement-checks`: the placement record stores the spot from the last reposition beside the drawn box, so the checks compare one moment.
- 2026-12-02: The redacted capture keeps the page's host as written while the product manager is the only user who turns submits on. Section 7 holds when the choice is revisited.
- 2026-12-02: The capture test helpers step ahead of `menu-submit` merged in ArieFisher/dynamic-rounding#912. Sprint `menu-submit` merged in ArieFisher/dynamic-rounding#917 without the inbox sink: the service worker pulls the redacted capture and writes one debug row.
