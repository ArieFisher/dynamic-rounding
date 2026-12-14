---
plan_version: 1
---

# Sprint: the open issues of 2026-12-14

## Intent

On 2026-12-14 the repository holds 24 open issues. This sprint closes every one a sprint session can deliver, and routes each of the others to a person or to a close, so no open issue is left without a next step.

Once this sprint merges:

- A right-click and the menu toggle act only on a data table, and a table under content a page hides while a modal is open gets its table pillbox when the modal closes.
- The lens preview redraws with the lens metrics after a page rewrites a table that is on, and a capture holds its subject's metrics record and keeps its redacted seed on a table of about 1,000 cells.
- A very long cell reads in time that grows no faster than its length times its logarithm, with every result unchanged.
- Python rounds as the Sheets library and the extension do on fractional steps and large exact ties.
- The plugin reads escaped and reference-style markdown links and code as markdown draws them.
- The extension's test code builds fake elements one way, and the table pillbox view holds one resize observer.
- Three living documents state the nest rule, the dependency direction, and the modal dialog limit.

## Every open issue, routed

| Issue | Route |
| --- | --- |
| [#880](https://github.com/ArieFisher/dynamic-rounding/issues/880) test helper duplicates | Task `test-helper-fold` |
| [#637](https://github.com/ArieFisher/dynamic-rounding/issues/637) right-click on a grid that fails the data test | Task `menu-data-tables-only` |
| [#619](https://github.com/ArieFisher/dynamic-rounding/issues/619) tables under content a modal hides | Task `unhidden-rescan` |
| [#1035](https://github.com/ArieFisher/dynamic-rounding/issues/1035) one resize observer per table | Task `table-pillbox-observer` |
| [#1061](https://github.com/ArieFisher/dynamic-rounding/issues/1061) lens preview after a re-apply pass | Task `preview-after-reapply` |
| [#797](https://github.com/ArieFisher/dynamic-rounding/issues/797) long cells | Task `long-cell-linear` |
| [#223](https://github.com/ArieFisher/dynamic-rounding/issues/223) Python rounding | Task `python-rounding-parity` |
| [#946](https://github.com/ArieFisher/dynamic-rounding/issues/946) redacted seed and the character cap | Task `seed-without-nulls` |
| [#560](https://github.com/ArieFisher/dynamic-rounding/issues/560) lens metrics in the capture | Task `capture-lens-metrics` |
| [#736](https://github.com/ArieFisher/dynamic-rounding/issues/736) plugin markdown links and code | Task `plugin-markdown-ranges` |
| [#614](https://github.com/ArieFisher/dynamic-rounding/issues/614), [#696](https://github.com/ArieFisher/dynamic-rounding/issues/696), [#753](https://github.com/ArieFisher/dynamic-rounding/issues/753) | Task `canon-docs` |
| [#1059](https://github.com/ArieFisher/dynamic-rounding/issues/1059) second rounding for the lens metrics | Close, path 2; Decisions holds the reason |
| [#730](https://github.com/ArieFisher/dynamic-rounding/issues/730) plugin hooks header | Close: already fixed on `main` |
| [#773](https://github.com/ArieFisher/dynamic-rounding/issues/773) bump workflow wait | Close: the wait is gone on `main` |
| [#1067](https://github.com/ArieFisher/dynamic-rounding/issues/1067), [#1068](https://github.com/ArieFisher/dynamic-rounding/issues/1068), [#1058](https://github.com/ArieFisher/dynamic-rounding/issues/1058), [#1009](https://github.com/ArieFisher/dynamic-rounding/issues/1009), [#1045](https://github.com/ArieFisher/dynamic-rounding/issues/1045), [#942](https://github.com/ArieFisher/dynamic-rounding/issues/942) | A person, on `main`; "Out of this sprint" holds the reason |
| [#919](https://github.com/ArieFisher/dynamic-rounding/issues/919) open questions from a refactor pass | The product manager's triage; "Out of this sprint" holds the reason |
| [#889](https://github.com/ArieFisher/dynamic-rounding/issues/889) planted bug runs across machines | Stays open, path 2 for now; "Out of this sprint" holds the reason |

The three closes and the triage need no session. Once the plan merges, the product manager closes #1059, #730, and #773, each with the reason this table and "Current behavior" under Simplicity give.

## Out of this sprint

- **Six issues change a protected path.** The publish step of the sprint session workflow publishes no commit that changes the workflows, `.agents/`, `.claude/`, the opencode configuration, the secret command guard, the sprint controller, or the sprint plan check ([#1032](https://github.com/ArieFisher/dynamic-rounding/issues/1032)). Each of these issues changes one, so a sprint session cannot deliver it, and a person makes it on `main`. This is a forced difference: the protected-path rule exists so an unattended session cannot change the tooling that runs it. Each issue's recommended path stands, checked on `main` at 1cd4686:
  - #1067: `readState` reads the merged pull requests before the open ones (sprint controller, `merged:` above `open:`). Path A.
  - #1068: the recording step reads turns and duration from the agent's own output. Path A, after a read of opencode's output format, and the duration from the session step's own times.
  - #1058: the bundle step bundles `START..HEAD` alone. Path A.
  - #1009: the gather step writes only `plan-change-issues.json`. Path A.
  - #1045: no setup script exists in `scripts/`; the installs sit in the sprint session workflow.
  - #942: the Claude Code hook matches `Bash` alone, and the Antigravity hook `run_command` alone.
- **#919 holds 34 questions, not one change.** A check on `main` found one already fixed (the sprint-stack folder rule) and one likely fixed (the mark glyph copy); the rest still hold. Many are product choices (the "No doc impact" phrase, the `SKILL.md` exception, which definition of "needs no decision" is canonical), and several change `.agents/`. Recommended: the product manager answers them in one session, which splits the answers into issues a later sprint can plan.
- **#889 changes only how long a measurement takes.** No sprint now runs a planted bug measurement, and the issue's estimate of the gain is a guess. Recommended: keep it open, at path 2, until a sprint plans a measurement.
- **The Python suite in CI.** CI runs no Python suite, so `python-rounding-parity` holds its own run in its pull request. Adding a Python job changes `.github/`, a protected path; it becomes a draft issue for the product manager if the task's review asks for it.

## Decisions

Every decision below is recommended. The product manager approves them all by merging this plan, or changes one in the plan's pull request.

- **#637, path A.** Path A removes the defect with a change of about 2 lines at the right-click. Path B makes every setter refuse an unregistered table, which breaks about 70 setter calls in the test suite and leaves a table pass able to write cells whose originals no setter stores. Path B's wider guard becomes a draft issue only if a second writer of unregistered tables appears.
- **#619, path 2.** The observer that watches for added nodes takes the `aria-hidden` attribute too, so no second observer runs on a page. Rejected: path 3, which needs a definition of "main content" the code does not hold, and contradicts the reason detection reads the mark up to the page root (a page root hidden behind a dialog). Rejected: path 4, which would put a table pillbox on a table drawn for screen readers alone.
- **#1061, option 1.** One redraw read per re-apply burst, while the sidebar is open, keeps the preview and the figures from the same data. A redraw read classifies the table again with no cell cap; the re-apply observer already stops for a table above the cell cap, so a burst on such a table starts no read.
- **#1059, path 2: close.** Measured in Node on `main`: 10,000 second roundings take about 36 ms, against about 395 ms to classify the same cells. Carrying the value out of the table step changes the shared table step's output on three platforms, and the lens choice rounds at its own two lenses whatever the fix, so a second rounding stays.
- **#560, path 1 and path A.** The capture holds the subject's metrics record under the subject's own table settings, computed at capture time, and no pairs. This reverses nothing: the 2026-10-19 decision on #560 chose path 1 for the plan the lens-metrics-foundation plan superseded.
- **#946, path a.** A seed node leaves out a field with no value. Measured on `main`: an element node shrinks from about 177 characters to about 72, a text node from about 204 to about 53. Rejected: path b, a lower element cap, which drops the seed on the mid-size tables where a fixture helps most.
- **#797, no result changes.** Every fix reads the same cell to the same classification. The sign check and the bracket check, which the issue's update offered to limit or remove, already read the cell in linear time on `main`, so no choice remains for them.
- **#223, path 1 for both rules.** The extension's rounding is the truth.
- **#736, all four forms.** A reference link counts only when the reply block defines its label, as markdown draws it. Rejected: listing the forms as known limits, since each fix is a small change to one scan.
- **#753, path 2.** The extension leaves a table in a modal dialog without a usable table pillbox, and the extension README states it. Rejected: path 1, an element inside the page's markup, which a framework-built page can remove or crash on, the reason every table pillbox sits in the page body. At feedback mode 2, the `covered` placement check can fire on such a table; that stays, since it reports a true fact.
- **#696.** The issue holds a title alone. This plan takes it to mean one rule in "The parts" of `docs/design.md` that names the principle the section's rules already follow.
- **#880, path 1.** All four duplicates fold into the shared path.

## Design

### Test helpers first

`test-helper-fold` changes the test helpers that `menu-data-tables-only`, `table-pillbox-observer`, and `preview-after-reapply` each extend, in the detection, table pillbox, and sidebar test pieces. It goes first, under "Reuse and duplicates" in `AGENTS.md`, so the three tasks build on one builder and the green suite proves the fold changed nothing.

### Only data tables take a right-click

When nomination finds no data table above the clicked element, the right-click target finder falls back to the outermost grid-looking element the geometry probe qualifies, with no data test (`detect.js`, `findTargetTable`). The fix applies the data test to that fallback, as the nomination path does. The model's setters stay as they are. The sentence in `docs/design.md` on the lens choice for "a table with no registry entry" at its first settings write, the comments that describe a settings write registering a table, and any code left with no caller go in the same change.

### Scan again when the hidden mark comes off

The document-wide observer watches `childList` alone today, and a pending table whose re-test finds the mark drops its watch. The observer gains the `aria-hidden` attribute with its old value. On a change from "true" to anything else, the content script runs the added-node pass over the element, which re-tests every table under it, a dropped pending table included. The added-node pass already reads only the subtree it is given, so the cost is one subtree scan per mark removal.

### One resize observer

Each table pillbox holds its own resize observer today, and each calls the reposition of every table pillbox. One observer for the view, created with the first table pillbox, calls the reposition once per callback, and a callback carries every table that resized in that frame.

### The preview follows a re-apply pass

The sidebar's handler for the lens metrics notice draws the figures alone today. It sends a redraw read instead, as the handler for a settings notice does. The responder stores the figures without publishing, so no second notice follows.

### Long cells

Timed on `main` at 1cd4686 in Node, best of three runs of the whole cell classification:

| Cell | Characters | Time |
| --- | --- | --- |
| " 12 a.co" repeated 7,000 / 14,000 times | 56,000 / 112,000 | about 250 / 1,000 ms |
| " a.co/2021-06-03" repeated 3,000 / 6,000 times | 48,000 / 96,000 | 68 / 231 ms |
| 4,000 / 8,000 / 16,000 dates | 44,000 / 88,000 / 176,000 | 97 / 257 / 903 ms |
| "5", k spaces, "to", k spaces, "18 pts", at k of 12,500 / 25,000 | 25,000 / 50,000 | 488 / 1,896 ms |

Three steps grow with the square of the length:

- The masked range check compares each number with every masked range. The fix sorts the ranges once by start, keeps the running maximum of their ends, and finds each number's overlap by binary search. An identifier range ends at the number's digits, not the whole match, so identifier ranges take a list of their own.
- The address check compares each date and time with every address, and the held-value check each date with every value. The same sorted search serves both.
- The number reader's format-mark pattern tests, for each whitespace character, its whole whitespace run in both directions. A whitespace character stays only when its whole run has a digit on each side, so one pass over each whitespace run gives the same text.

### The capture

`seed-without-nulls` goes first because both capture tasks change the redaction shape and its version; in a chain each raises it by one. `capture-lens-metrics` builds the record with the code that builds the active table's lens metrics, called for the subject. It runs one classification pass of the subject at capture time, with no cell cap; a capture is a deliberate press, at most 10 per page.

### Markdown links and code

The markdown adapter's scan for links and code spans follows the CommonMark rules for the four forms: an escaped backtick or bracket is literal, a code span binds before link brackets, and a reference link resolves only against a definition in the same reply block.

### Documents

`canon-docs` changes three rows of the vocabulary, one rule in the design document, and one paragraph of the extension README. No other task changes those lines.

### Chains

Dependencies follow shared files. `test-helper-fold` comes before the three tasks that extend its helpers. `menu-data-tables-only` and `unhidden-rescan` both change the detection and controller tests and the content script's right-click and registration code, so they form a chain, the risky one first: the right-click change alters what reaches the registry, and the rescan builds on that path. `seed-without-nulls` comes before `capture-lens-metrics`. The other four tasks share no file with any task but the vocabulary and the living documents, on rows and lines no other task changes; a session in `conflict` mode covers a collision there.

## Simplicity

Read on `main` at 1cd4686. Line counts are estimates from reading the code, not from a prototype.

1. **Altitude.** Each fix sits where the defect starts. `menu-data-tables-only` applies the data test where the unqualified element enters the action path, not in each setter. `unhidden-rescan` reuses the added-node pass rather than adding a second detection path. `long-cell-linear` changes the three quadratic loops, not a cap on cell length. `python-rounding-parity` changes Python's one rounding helper. `preview-after-reapply` removes the one narrower draw path, so every sidebar redraw comes from the redraw read.
2. **Size.** Product code, by task: `menu-data-tables-only` about 2 lines and a few comments; `unhidden-rescan` about 8; `table-pillbox-observer` about 10, with the per-table observer field removed; `preview-after-reapply` about 3, removing the figures-only draw; `long-cell-linear` about 40 to 60 across three files; `python-rounding-parity` about 10 to 15; `seed-without-nulls` about 5 to 10; `capture-lens-metrics` about 25, for the requirement that a capture holds its subject's figures; `plugin-markdown-ranges` about 30, for the four forms; `test-helper-fold` shrinks the test helpers. Tests add case rows in each task.
3. **Reuse and duplicates.** `test-helper-fold` merges the duplicates the other extension tasks pass through, as its own `refactor/` pull request first. `capture-lens-metrics` reuses the dataset read and the lens metrics build the active table uses, and the lens preview's sample read shares that dataset read. `unhidden-rescan` reuses the added-node pass and the one document-wide observer. `long-cell-linear` serves the masked range check and the address check with one sorted search.
4. **Removals.** `preview-after-reapply` removes the figures-only draw in the sidebar. `table-pillbox-observer` removes the resize observer field from each table pillbox's record. `test-helper-fold` removes the button stub, two field aliases, the active table answer helper's second path, and the child recorder.
5. **Orphans.** `menu-data-tables-only` may leave the lens choice line in the settings write with no caller outside tests; the task removes it, its comment, and the design document sentence if so. `seed-without-nulls` changes the header rule that every field holds null, for seed nodes alone. No other task leaves a reader-less function or field.
6. **Efficiency and bounds.** `preview-after-reapply` adds one redraw read per re-apply burst while the sidebar is open; the re-apply observer collapses a burst into one pass and stops above the cell cap, so the cell cap bounds the read's table. `capture-lens-metrics` adds one classification pass per capture, bounded by the content script's cap of 10 capture requests per page. `unhidden-rescan` adds one subtree scan per removal of an `aria-hidden` mark; the scan is the added-node pass, whose walks the detection settings already cap. `long-cell-linear` removes repeated scans. No task adds a wait, a retry, or a queue.
7. **Vocabulary.** Terms each task touches, all existing rows: data test, geometry probe, registry, active, menu toggle (`menu-data-tables-only`); accessibility artifact, load-time scan, pending table (`unhidden-rescan`); table pillbox view, reposition under the settle delay row (`table-pillbox-observer`); lens preview, lens metrics notice, redraw read (`preview-after-reapply`); masked range, address, number reader, format mark (`long-cell-linear`); shared case table under "How the code is shared" in the design document, step, offset (`python-rounding-parity`); redacted seed, redaction shape, capture state, metrics record (`seed-without-nulls`, `capture-lens-metrics`); markup range, reply block, markdown table (`plugin-markdown-ranges`); qualifying element, nest, chain root, containment chain, port, adapter, core (`canon-docs`). No new term is needed. "Reference link" is markdown's own term, used in the markup range row as markdown names it.
8. **Current behavior.** Each defect reproduces on `main` at 1cd4686:
   - #637: in a test sandbox, an unmarked grid of six one-cell rows passes the geometry probe and fails the data test; after a right-click it is active with no registry entry, and after the menu toggle it is on and in the registry with no shape fingerprint and no table pillbox. The geometry probe fallback in `findTargetTable` returns with no data test.
   - #619: the document-wide observer observes `document.body` with `childList` and `subtree` alone, and a pending table whose re-test returns an artifact is dropped.
   - #1035: `createTablePillbox` builds one resize observer per table, each calling the reposition of every table pillbox.
   - #1061: the sidebar's lens metrics notice handler calls the figures draw alone; only the redraw read refreshes the preview's samples and max magnitude.
   - #797: the timings under "Long cells". The identifier scan, the sign check (capped at 24 characters before each number), and the bracket check already run in linear time; the issue text predates those changes.
   - #223: run on both platforms: 603.84 at -1.75 gives 608 in JavaScript and 607.5 in Python; 1234567890.5 at -9 gives 1234567891 and 1234567890; 16777216.5 at -7 gives 16777217 and 16777216; 12.34 at -2 gives 12 and 12.3; 12.3 at -1.5 gives 13 and 12.5.
   - #946: the seed builder fills every absent field with null; measured node sizes under Decisions. A 1,000-cell table's seed is about 600,000 characters (estimate), past the 500,000-character cap.
   - #560: no lens metrics field in the capture library or the redaction shape (version 7).
   - #736: run through the plugin's text table step: `` \`12,345\` 67,890 `` keeps 12,345; `[a\]12,345](x)`, `[12,345][ref]`, and ``[a `]` 12,345](x)`` each round 12,345.
   - #614: the "qualifying element" and "nest" rows state the unconditional rule; `chainRootOf` keeps the outermost qualifying element below the nearest cell, as the "containment chain" row states.
   - #753: the table pillbox sits in the page body with `position: absolute`; #751's anchor positioning was reverted by #758, so the issue's "before #751" case is what ships. In headless Chromium, a body-level button at the largest `z-index` over a table in a dialog opened with `showModal()` takes no click.
   - #730: the plugin's hooks module has no header comment; the comment on the on/off value states nothing stores it.
   - #773: the bump workflow turns on auto-merge and holds no wait loop.

## Dependency graph

```mermaid
flowchart TD
  t_canon_docs["canon-docs"]
  t_capture_lens_metrics["capture-lens-metrics"]
  t_long_cell_linear["long-cell-linear"]
  t_menu_data_tables_only["menu-data-tables-only"]
  t_plugin_markdown_ranges["plugin-markdown-ranges"]
  t_preview_after_reapply["preview-after-reapply"]
  t_python_rounding_parity["python-rounding-parity"]
  t_seed_without_nulls["seed-without-nulls"]
  t_table_pillbox_observer["table-pillbox-observer"]
  t_test_helper_fold["test-helper-fold"]
  t_unhidden_rescan["unhidden-rescan"]
  t_seed_without_nulls --> t_capture_lens_metrics
  t_test_helper_fold --> t_menu_data_tables_only
  t_test_helper_fold --> t_preview_after_reapply
  t_test_helper_fold --> t_table_pillbox_observer
  t_menu_data_tables_only --> t_unhidden_rescan
```
