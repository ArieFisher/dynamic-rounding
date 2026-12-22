---
plan_version: 1
---

# Sprint: the open issues of 2026-12-15

## Intent

On 2026-12-15 the repository holds 16 open issues. This sprint closes every one a sprint session can deliver, and routes each of the others to a person or to a close, so no open issue is left without a next step.

Once this sprint merges:

- A right-click and the menu toggle act only on a data table, and a table under content a page hides while a modal is open gets its table pillbox when the modal closes.
- The lens preview redraws with the lens metrics after a page rewrites a table that is on, and a capture holds its subject's metrics record and keeps its redacted seed on a table of about 1,000 cells.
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
| [#223](https://github.com/ArieFisher/dynamic-rounding/issues/223) Python rounding | Task `python-rounding-parity` |
| [#946](https://github.com/ArieFisher/dynamic-rounding/issues/946) redacted seed and the character cap | Task `seed-without-nulls` |
| [#560](https://github.com/ArieFisher/dynamic-rounding/issues/560) lens metrics in the capture | Task `capture-lens-metrics` |
| [#736](https://github.com/ArieFisher/dynamic-rounding/issues/736) plugin markdown links and code | Task `plugin-markdown-ranges` |
| [#614](https://github.com/ArieFisher/dynamic-rounding/issues/614), [#696](https://github.com/ArieFisher/dynamic-rounding/issues/696), [#753](https://github.com/ArieFisher/dynamic-rounding/issues/753) | Task `canon-docs` |
| [#1067](https://github.com/ArieFisher/dynamic-rounding/issues/1067), [#1009](https://github.com/ArieFisher/dynamic-rounding/issues/1009), [#942](https://github.com/ArieFisher/dynamic-rounding/issues/942) | A person, on `main`; "Out of this sprint" holds the reason |
| [#889](https://github.com/ArieFisher/dynamic-rounding/issues/889) planted bug runs across machines | Stays open, path 2 for now; "Out of this sprint" holds the reason |

## Out of this sprint

- **Three issues change a protected path.** The publish step of the sprint session workflow publishes no commit that changes the workflows, `.agents/`, `.claude/`, the opencode configuration, the secret command guard, the sprint controller, or the sprint plan check ([#1032](https://github.com/ArieFisher/dynamic-rounding/issues/1032)). Each of these issues changes one, so a sprint session cannot deliver it, and a person makes it on `main`. This is a forced difference: the protected-path rule exists so an unattended session cannot change the tooling that runs it. Each issue's recommended path stands, checked on `main` at 84f69fa:
  - #1067: `readState` reads the merged pull requests before the open ones (sprint controller, `merged:` above `open:`). Path A.
  - #1009: the gather step writes only `plan-change-issues.json`. Path A.
  - #942: the Claude Code hook matches `Bash` alone, and the Antigravity hook `run_command` alone.
- **#889 changes only how long a measurement takes.** No sprint now runs a planted bug measurement, and the issue's estimate of the gain is a guess. Recommended: keep it open, at path 2, until a sprint plans a measurement.
- **The Python suite in CI.** CI runs no Python suite, so `python-rounding-parity` holds its own run in its pull request. Adding a Python job changes `.github/`, a protected path; it becomes a draft issue for the product manager if the task's review asks for it.

## Decisions

Every decision below is recommended. The product manager approves them all by merging this plan, or changes one in the plan's pull request.

- **#637, path A.** Path A removes the defect with a change of about 2 lines at the right-click. Path B makes every setter refuse an unregistered table, which breaks about 70 setter calls in the test suite and leaves a table pass able to write cells whose originals no setter stores. Path B's wider guard becomes a draft issue only if a second writer of unregistered tables appears.
- **#619, path 2.** The observer that watches for added nodes takes the `aria-hidden` attribute too, so no second observer runs on a page. Rejected: path 3, which needs a definition of "main content" the code does not hold, and contradicts the reason detection reads the mark up to the page root (a page root hidden behind a dialog). Rejected: path 4, which would put a table pillbox on a table drawn for screen readers alone.
- **#1061, option 1.** One redraw read per re-apply burst, while the sidebar is open, keeps the preview and the figures from the same data. A redraw read classifies the table again with no cell cap; the re-apply observer already stops for a table above the cell cap, so a burst on such a table starts no read.
- **#560, path 1 and path A.** The capture holds the subject's metrics record under the subject's own table settings, computed at capture time, and no pairs. This reverses nothing: the 2026-10-19 decision on #560 chose path 1 for the plan the lens-metrics-foundation plan superseded.
- **#946, path a.** A seed node leaves out a field with no value. Measured on `main`: an element node shrinks from about 177 characters to about 72, a text node from about 204 to about 53. Rejected: path b, a lower element cap, which drops the seed on the mid-size tables where a fixture helps most.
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

### The capture

`seed-without-nulls` goes first because both capture tasks change the redaction shape and its version; in a chain each raises it by one. `capture-lens-metrics` builds the record with the code that builds the active table's lens metrics, called for the subject. It runs one classification pass of the subject at capture time, with no cell cap; a capture is a deliberate press, at most 10 per page.

### Markdown links and code

The markdown adapter's scan for links and code spans follows the CommonMark rules for the four forms: an escaped backtick or bracket is literal, a code span binds before link brackets, and a reference link resolves only against a definition in the same reply block.

### Documents

`canon-docs` changes three rows of the vocabulary, one rule in the design document, and one paragraph of the extension README. No other task changes those lines.

### Chains

Dependencies follow shared files. `test-helper-fold` comes before the three tasks that extend its helpers. `menu-data-tables-only` and `unhidden-rescan` both change the detection and controller tests and the content script's right-click and registration code, so they form a chain, the risky one first: the right-click change alters what reaches the registry, and the rescan builds on that path. `seed-without-nulls` comes before `capture-lens-metrics`. The other three tasks share no file with any task but the vocabulary and the living documents, on rows and lines no other task changes; a session in `conflict` mode covers a collision there.

## Simplicity

Read on `main` at 84f69fa. Line counts are estimates from reading the code, not from a prototype.

1. **Altitude.** Each fix sits where the defect starts. `menu-data-tables-only` applies the data test where the unqualified element enters the action path, not in each setter. `unhidden-rescan` reuses the added-node pass rather than adding a second detection path. `python-rounding-parity` changes Python's one rounding helper. `preview-after-reapply` removes the one narrower draw path, so every sidebar redraw comes from the redraw read.
2. **Size.** Product code, by task: `menu-data-tables-only` about 2 lines and a few comments; `unhidden-rescan` about 8; `table-pillbox-observer` about 10, with the per-table observer field removed; `preview-after-reapply` about 3, removing the figures-only draw; `python-rounding-parity` about 10 to 15; `seed-without-nulls` about 5 to 10; `capture-lens-metrics` about 25, for the requirement that a capture holds its subject's figures; `plugin-markdown-ranges` about 30, for the four forms; `test-helper-fold` shrinks the test helpers. Tests add case rows in each task.
3. **Reuse and duplicates.** `test-helper-fold` merges the duplicates the other extension tasks pass through, as its own `refactor/` pull request first. `capture-lens-metrics` reuses the dataset read and the lens metrics build the active table uses, and the lens preview's sample read shares that dataset read. `unhidden-rescan` reuses the added-node pass and the one document-wide observer.
4. **Removals.** `preview-after-reapply` removes the figures-only draw in the sidebar. `table-pillbox-observer` removes the resize observer field from each table pillbox's record. `test-helper-fold` removes the button stub, two field aliases, the active table answer helper's second path, and the child recorder.
5. **Orphans.** `menu-data-tables-only` may leave the lens choice line in the settings write with no caller outside tests; the task removes it, its comment, and the design document sentence if so. `seed-without-nulls` changes the header rule that every field holds null, for seed nodes alone. No other task leaves a reader-less function or field.
6. **Efficiency and bounds.** `preview-after-reapply` adds one redraw read per re-apply burst while the sidebar is open; the re-apply observer collapses a burst into one pass and stops above the cell cap, so the cell cap bounds the read's table. `capture-lens-metrics` adds one classification pass per capture, bounded by the content script's cap of 10 capture requests per page. `unhidden-rescan` adds one subtree scan per removal of an `aria-hidden` mark; the scan is the added-node pass, whose walks the detection settings already cap. No task adds a wait, a retry, or a queue.
7. **Vocabulary.** Terms each task touches, all existing rows: data test, geometry probe, registry, active, menu toggle (`menu-data-tables-only`); accessibility artifact, load-time scan, pending table (`unhidden-rescan`); table pillbox view, reposition under the settle delay row (`table-pillbox-observer`); lens preview, lens metrics notice, redraw read (`preview-after-reapply`); shared case table under "How the code is shared" in the design document, step, offset (`python-rounding-parity`); redacted seed, redaction shape, capture state, metrics record (`seed-without-nulls`, `capture-lens-metrics`); markup range, reply block, markdown table (`plugin-markdown-ranges`); qualifying element, nest, chain root, containment chain, port, adapter, core (`canon-docs`). No new term is needed. "Reference link" is markdown's own term, used in the markup range row as markdown names it.
8. **Current behavior.** Each defect reproduces on `main` at 84f69fa:
   - #637: in a test sandbox, an unmarked grid of six one-cell rows passes the geometry probe and fails the data test; after a right-click it is active with no registry entry, and after the menu toggle it is on and in the registry with no shape fingerprint and no table pillbox. The geometry probe fallback in `findTargetTable` returns with no data test.
   - #619: the document-wide observer observes `document.body` with `childList` and `subtree` alone, and a pending table whose re-test returns an artifact is dropped.
   - #1035: `createTablePillbox` builds one resize observer per table, each calling the reposition of every table pillbox.
   - #1061: the sidebar's lens metrics notice handler calls the figures draw alone; only the redraw read refreshes the preview's samples and max magnitude.
   - #223: run on both platforms: 603.84 at -1.75 gives 608 in JavaScript and 607.5 in Python; 1234567890.5 at -9 gives 1234567891 and 1234567890; 16777216.5 at -7 gives 16777217 and 16777216; 12.34 at -2 gives 12 and 12.3; 12.3 at -1.5 gives 13 and 12.5.
   - #946: the seed builder fills every absent field with null; measured node sizes under Decisions. A 1,000-cell table's seed is about 600,000 characters (estimate), past the 500,000-character cap.
   - #560: no lens metrics field in the capture library or the redaction shape (version 7).
   - #736: run through the plugin's text table step: `` \`12,345\` 67,890 `` keeps 12,345; `[a\]12,345](x)`, `[12,345][ref]`, and ``[a `]` 12,345](x)`` each round 12,345.
   - #614: the "qualifying element" and "nest" rows state the unconditional rule; `chainRootOf` keeps the outermost qualifying element below the nearest cell, as the "containment chain" row states.
   - #753: the table pillbox sits in the page body with `position: absolute`; #751's anchor positioning was reverted by #758, so the issue's "before #751" case is what ships. In headless Chromium, a body-level button at the largest `z-index` over a table in a dialog opened with `showModal()` takes no click.

## Dependency graph

```mermaid
flowchart TD
  t_canon_docs["canon-docs"]
  t_capture_lens_metrics["capture-lens-metrics"]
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

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 10 of 10 tasks done
> - 57m elapsed
> - 13 tries · 2h 56m agent time

```mermaid
flowchart TD
  t_canon_docs["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/canon-docs.md'>canon-docs</a><br/>merged · #1101"]
  t_capture_lens_metrics["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/capture-lens-metrics.md'>capture-lens-metrics</a><br/>merged · #1111"]
  t_menu_data_tables_only["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/menu-data-tables-only.md'>menu-data-tables-only</a><br/>merged · #1107"]
  t_plugin_markdown_ranges["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/plugin-markdown-ranges.md'>plugin-markdown-ranges</a><br/>merged · #1113"]
  t_preview_after_reapply["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/preview-after-reapply.md'>preview-after-reapply</a><br/>merged · #1105"]
  t_python_rounding_parity["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/python-rounding-parity.md'>python-rounding-parity</a><br/>merged · #1106"]
  t_seed_without_nulls["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/seed-without-nulls.md'>seed-without-nulls</a><br/>merged · #1102"]
  t_table_pillbox_observer["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/table-pillbox-observer.md'>table-pillbox-observer</a><br/>merged · #1109"]
  t_test_helper_fold["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/test-helper-fold.md'>test-helper-fold</a><br/>merged · #1103"]
  t_unhidden_rescan["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1080-issue-sweep/tasks/unhidden-rescan.md'>unhidden-rescan</a><br/>merged · #1112"]
  t_seed_without_nulls --> t_capture_lens_metrics
  t_test_helper_fold --> t_menu_data_tables_only
  t_test_helper_fold --> t_preview_after_reapply
  t_test_helper_fold --> t_table_pillbox_observer
  t_menu_data_tables_only --> t_unhidden_rescan
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_canon_docs,t_capture_lens_metrics,t_menu_data_tables_only,t_plugin_markdown_ranges,t_preview_after_reapply,t_python_rounding_parity,t_seed_without_nulls,t_table_pillbox_observer,t_test_helper_fold,t_unhidden_rescan done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| canon-docs | merged · #1101 | 1 | 5m | Claude Code |
| plugin-markdown-ranges | merged · #1113 | 2 (1 failed) | 55m | opencode |
| python-rounding-parity | merged · #1106 | 1 | 16m | opencode |
| seed-without-nulls | merged · #1102 | 1 | 8m | Claude Code |
| test-helper-fold | merged · #1103 | 1 | 8m | Claude Code |
| menu-data-tables-only | merged · #1107 | 2 | 13m | Claude Code |
| preview-after-reapply | merged · #1105 | 1 | 5m | Claude Code |
| table-pillbox-observer | merged · #1109 | 1 | 19m | opencode |
| capture-lens-metrics | merged · #1111 | 1 | 20m | opencode |
| unhidden-rescan | merged · #1112 | 2 | 23m | opencode |
| **Total** | 10 done | 13 (1 failed) | 2h 56m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort for tasks.

### Manual tests

- [ ] Run the plugin test prompt in `claude-code-plugin/README.md` on the table the model writes, and compare it with the text under the prompt. The reference link keeps its digits, the number between escaped backticks rounds, and the escaped bracket and the code span holding a bracket keep theirs. (#1113)
- [ ] Section 47: before the press neither table has a table pillbox; after the press both do. (#1112)
- [ ] Sections 16a and 16b: neither the table nor the grid has a table pillbox at load. (#1112)
- [ ] Section 12: right-click a cell; a table pillbox appears on the whole grid, and "Simplify" rounds it. (#1107)
- [ ] Section 17d: right-click a cell, then choose "Simplify"; nothing on the page changes, and the sidebar stays unbound. (#1107)
- [ ] Section 23a, with the sidebar open on the native table and that table on: press "Write a new number". The Lens metrics section and the lens preview both redraw within a moment, and the controls keep their values. (#1105)

## Session lines

- [run canon-docs v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49448444198), published: Sprint session in run mode: 52 turns, 4m, on `claude-opus-5-5` at medium effort.
- [run plugin-markdown-ranges v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49448446417), published nothing: Sprint session in run mode: 169 turns, 22m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [run python-rounding-parity v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49448448760), published: Sprint session in run mode: 110 turns, 14m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [run seed-without-nulls v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49448451307), published: Sprint session in run mode: 60 turns, 7m, on `claude-opus-5-5` at medium effort.
- [run test-helper-fold v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49448502440), published: Sprint session in run mode: 70 turns, 7m, on `claude-opus-5-5` at medium effort.
- [run menu-data-tables-only v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49449800618), published: Sprint session in run mode: 95 turns, 11m, on `claude-opus-5-5` at medium effort.
- [run preview-after-reapply v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49449803034), published: Sprint session in run mode: 72 turns, 4m, on `claude-opus-5-5` at medium effort.
- [run table-pillbox-observer v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49449805615), published: Sprint session in run mode: 155 turns, 18m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [run capture-lens-metrics v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49450048108), published: Sprint session in run mode: 174 turns, 18m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [conflict menu-data-tables-only v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49451553075), published: Sprint session in conflict mode: 8 turns, 1m, on `claude-opus-5-5` at medium effort.
- [run plugin-markdown-ranges v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49451678779), published: Sprint session in run mode: 217 turns, 31m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [run unhidden-rescan v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49451929440), published: Sprint session in run mode: 162 turns, 19m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [conflict unhidden-rescan v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49454729097), published: Sprint session in conflict mode: 34 turns, 1m, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.

## Improvements

Read from the sprint dashboard, the run records, and each session's output folder and log. Each improvement is also a follow-up issue; the retrospective pull request's `Follow-ups:` line links them. Ordered by the agent time each would have saved.

1. **Keep an opencode session running when a subagent asks for a permission.** The first try of `plugin-markdown-ranges` ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/49448446417)) ended on the error "Cancelled a request for input this run cannot answer: Web Search", while its re-review subagent ran in the background, and the run exited with code 1. By then the try held five commits, passing suites, and fixes for every finding of the first review; it lacked the re-review's answer and its pull request text, so it published nothing. The second try started from `main` and redid the work in 217 turns and 31 minutes. The task's two tries hold 55 minutes of the sprint's 2 hours 56 minutes of agent time, and the second try was the sprint's last session. The change: a rule in the opencode configuration that the sprint session workflow writes, so a permission request from any agent of the run gets an answer and the session goes on. Guess, from the log alone: the request came from the subagent, because the main session's own web fetch earlier in the same run raised no request. Which rule answers it is not yet checked against opencode's permissions documentation.
2. **Hand a failed try's commits to the next try.** A diagnosis covers only a try stopped at the turn cap. A try that ends on an error, as the first try of `plugin-markdown-ranges` did, leaves its commits in its run's uploaded output, and the next try starts from `main` with no account of them. The change: when a run try ends with commits and no pull request text, the next try's output folder holds those commits and the end of the session output, as the diagnosis prompt step already gathers them. The next try then reviews and finishes the work rather than writing it again. This bounds the cost of any error that ends a session, a provider outage included, not only the one in improvement 1.
3. **Open a session's follow-up issues only when the session publishes.** The publish step opens follow-up issues before it checks for commits and pull request text. The failed try opened [#1108](https://github.com/ArieFisher/dynamic-rounding/issues/1108) from code that never merged: #1108 states that the adapter reads a reference definition inside a block quote, and the definition pattern on `main` reads a definition only at the start of a line after at most three spaces (read from the pattern). No pull request's `Follow-ups:` line links #1108, and its "Original finding" points to "this pull request", which never opened. The change: open follow-up issues after the push and the pull request, and none for a session that publishes nothing. #1108 needs its text checked against `main`.
4. **Name the edges of an outside specification in the task file.** `plugin-markdown-ranges` implements part of the CommonMark rules for link reference definitions. Its task file listed four forms and five cases, and left the definition's grammar open. The independent reviewer then found the grammar's edges one at a time: the second try ran five rounds of reviewer fixes (the definition grammar, a 999-character label bound, a line that ends in a carriage return, an escaped quote in a title, a space in a target), and the first try's review raised the shortcut fallback, a definition inside a block quote, and one inside a list item. The other nine tasks needed at most two rounds each. The change: when a task implements part of an outside specification, the sprint-plan skill has the plan name the sections in scope and the sections out of scope, with a case for each edge in scope, so the review reads against a stated scope.
5. **Check shared sections of the living documents when the plan builds its chains.** The plan's "Chains" stated that the tasks outside a chain change the living documents "on rows and lines no other task changes". Two conflict sessions followed, both in `docs/design.md`: `menu-data-tables-only` against #1105 in the list "State and messages in the extension", and `unhidden-rescan` against #1111 in the detection rule on cell walks with no cell cap. The two sessions took 4 minutes of agent time together, and each pull request waited for one more session and one more check run. The change: the sprint-plan skill's chain step lists, for each task, the sections of the design document it changes, and adds a dependency where two tasks share one. The saving is small; this is the lowest of the five.
