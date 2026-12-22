---
plan_version: 1
---

# Sprint: lens metrics foundation

## Intent

The sidebar gives the user no figure for what a lens does to the active table. The user moves the lens control and reads the lens preview's few samples, with no measure of how far the simplified table sits from the original or how much easier it is to read. The extension also simplifies every table at one shipped lens, -0.5, even when the finer lens of -0.25 would hold the same small count of digits and sit much closer to the originals.

Once this sprint merges, in the Chrome extension:

- The sidebar shows the three lens metrics for the active table, in a "Lens metrics" section that is open by default, below the lens control and above "Advanced": rounding error, distinct values (original beside simplified), and significant digits (original beside simplified).
- The figures change when the lens control moves, when another table setting changes, and when the page changes the data of a table that is on.
- When a table first becomes active, the content script runs the lens choice on the dataset, and the table starts at -0.25 or at -0.5, as the lens choice rule states. The lens control shows that lens whether the user opens the sidebar before the table's first simplification or after it, and the first simplification rounds at it.

## Out of this sprint

- The capture carrying the lens metrics. The October plan in `docs/sprint-plans/0559-lens-metrics.md` held it; a later change adds it once the figures exist.
- A Sheets or Python copy of the metrics module or the lens choice. Both platforms keep -0.5 as their default offset. The product manager scoped this sprint to the extension.
- The plugin. It reads the extension's settings contract, so it keeps the shipped -0.5 lens and shows no figures. The lens choice runs in the content script, which the plugin does not load.
- Crowding, in any display.
- The sidebar reading a virtualized grid's frozen max magnitude, which the lens preview lacks today too.

## Decisions

The product manager's choices on 2026-12-11:

- **This sprint replaces the October plan.** `docs/sprint-plans/0559-lens-metrics.md` was approved on 2026-10-19 and never built, and its account of the code no longer holds: the lens preview's samples now arrive on the redraw read, not on a request of their own. It gains a status marker pointing here.
- **The lens choice runs once per registry entry, when the table first becomes active, and its result is the table's starting lens.** A right-click, a first table pillbox press, and a shape change that registers the table fresh each make a table active. It runs on the dataset and the max magnitude the table holds at that moment. The sidebar binds only the active table, so the lens choice has run before any sidebar apply reaches the table, and an apply replaces the lens as it does today. A table that registers fresh runs the lens choice again when it next becomes active. Rejected: running it at the first simplification, which leaves a sidebar opened on a table that is off showing -0.5 until the press; and running it again on every change to the data, which can move the lens while the user reads the table.
- **The lens choice sends no settings notice.** The starting lens is the table's default, not a change to it, so a press still makes one settings write and sends one settings notice.
- **The application model holds the lens metrics of the active table alone.** A table that is not active holds no figures.
- **The figures use the vocabulary's terms,** "rounding error", "distinct values", and "significant digits", not RRE, DV, and NSD. Distinct values and significant digits show the original beside the simplified, e.g. "9 → 5" and "7.0 → 1.7". Rounding error shows one decimal place as a percentage.

These follow from rules already on `main` or decided on 2026-10-19, and need no new decision:

- **The dataset is every number the table rounds under its live table settings.** Excluded cells, dates, times, and identifier shapes stay out, as they stay out of the rounding. A zero joins it, with one significant digit and no rounding error.
- **The pairs use the table's own band rule.** Each simplified value is the value the shared set-aware rounding function returns under the lens, the dataset's max magnitude, and the table's `num_top`, so the figures describe the rounding the table shows.
- **An empty dataset, or an unbound sidebar, shows blank figures,** as the lens preview is blank.

## Design

### Task order

1. **`metrics-module`** defines the interface every later task builds against: pure functions from a list of pairs to the three figures, and the lens choice rule as a pure function of two metrics records. It reads no page, no settings, and no bus, so a later Sheets or Python copy runs the same case table.
2. **`metrics-in-model`** and **`metrics-widget`** run in parallel. The first makes the application model hold the active table's lens metrics and adds one state-change topic for them; it edits the content script and the application model. The second draws the "Lens metrics" section from a metrics record a test supplies; it edits the sidebar alone. The only file both can touch is the vocabulary, and the sprint's conflict mode settles a collision there.
3. **`metrics-redraw`** joins them: the sidebar reads the figures on the redraw read and redraws them on the state-change topic. It adds the manual test page section for the figures.
4. **`lens-choice`** runs last, so its effect shows in a sidebar that already redraws its figures.

### The model holds the figures; the sidebar draws them

The lens control writes the table settings at every stop it reaches (`setThumbValue` in the sidebar calls the apply), so figures held in the application model follow the lens control with no sidebar-side computation. The sidebar then holds no copy of the dataset and loads no metrics code. Rejected: the October design, in which the sidebar received every number in the dataset and computed the figures itself. It moved the dataset across contexts on every redraw and held a second account of the table's band rule in the sidebar.

The content script computes the figures from two passes that already run, with no walk of their own: the redraw read's pass that writes nothing, and a re-apply pass on the active table. The sidebar sends a redraw read on every activation and after every settings notice, so that pass covers a table that is off and every change of lens. A re-apply pass changes the data with no settings notice, so the state-change topic carries the figures after one.

### The lens choice rule

The lens choice computes the three figures twice over the dataset, once with `offset_top` and `offset_other` both at -0.5 and once with both at -0.25. The table simplifies at -0.25 when either condition holds; every comparison is between the -0.25 figure and the -0.5 figure, except significant digits, which is read at -0.25 alone:

1. Significant digits at -0.25 is below 2, and one of these holds:
   - distinct values are lower and rounding error is lower;
   - distinct values are higher and rounding error fell by more than 50%.
2. Significant digits at -0.25 is below 3, distinct values are lower, and rounding error fell by more than 70%.

Otherwise the table simplifies at -0.5. "Lower" and "higher" are strict, so equal distinct values match neither branch of condition 1 and fail condition 2. "Fell by more than 50%" means the rounding error at -0.25 is below half the rounding error at -0.5, and "by more than 70%" below three tenths of it. A rounding error at -0.5 of 0, or none (an empty dataset or a dataset of zeros), cannot fall, so those conditions fail.

The reason for the distinct-values test: -0.25 is the finer lens. A finer step usually lowers rounding error and raises the count of distinct values, which makes a table harder to read: 27,500,000 sits closer to 28,245,020 than 30,000,000 does, and holds three significant digits to its one. The rule takes the finer lens only when its gain in rounding error is large.

Worked datasets, computed with the shared rounding function at `num_top` 1 and a count of significant digits by the rule above (a scratch script, not the module this sprint builds):

| Dataset | At -0.5: error, distinct, digits | At -0.25: error, distinct, digits | Lens |
| --- | --- | --- | --- |
| 1,900,000; 2,050,000; 1,900,000; 3,400,000; 7,350,000; 7,150,000 | 2.74%, 4, 1.33 | 2.32%, 3, 1.83 | -0.25 (condition 1, first branch) |
| 9,050,000; 1,350,000; 8,950,000; 8,750,000; 9,950,000 | 1.45%, 3, 1.2 | 0.66%, 4, 1.8 | -0.25 (condition 1, second branch) |
| 7,050,000; 6,250,000; 5,200,000; 5,300,000 | 2.94%, 4, 1.5 | 0.63%, 3, 2.5 | -0.25 (condition 2) |
| 4,236,000; 1,813,000; 962,000; 7,451,000; 3,120,000 | 3.44%, 5, 1.4 | 1.47%, 5, 2.2 | -0.5 (equal distinct values) |
| 1,000,000; 2,000,000; 3,000,000 | 0%, 3, 1 | 0%, 3, 1 | -0.5 (no error to fall) |
| 3,253,708; 3,336,949; 2,763,708; 2,817,035; 2,301,846; 2,229,385; 1,541,236; 1,521,116; 1,457,295 | 6.41%, 5, 1.67 | 1.64%, 4, 2.67 | -0.25 (condition 2) |

### When the lens choice runs and what it stores

Every table becomes active through one intent, and the controller's subscriber to it runs the lens choice on a registry entry that has not run it. The controller reads the dataset through the one simplification pass, with nothing written, as the redraw read's responder does. The application model stores the result as the table's starting lens: every read of the table settings returns it where a table with no settings returned the shipped -0.5, and the model publishes no settings notice for it.

The sidebar sends a redraw read on each activation, so its lens control shows the starting lens on a table that is off. A press writes the on/off value alone, and its one settings notice carries the starting lens with the rest of the table settings. The table's first visible result is at that lens: the extension never shows a -0.5 result and then rewrites it.

## Simplicity

Counts are estimates from reading the content script, the application model, the event bus, and the sidebar at `main` e418fb0, not measured.

1. **Size.** The code grows; nothing comes out. Additions, each against its requirement: the metrics module, about 60 code lines and 10 comment lines, and the lens choice rule, about 15 code lines (the figures and the rule); about 30 code lines in the content script and the application model, and one topic on the event bus's list (the model holds the figures); about 25 lines of markup and style and 30 code lines in the sidebar (the "Lens metrics" section); about 15 code lines in the sidebar (the redraw); about 30 code lines in the content script and the application model (the lens choice and the starting lens). Tests and two manual test page sections add the rest.
2. **Duplicates.** The lens preview's pool (`numericPreviewCells` in the content script) and the metrics' dataset both read the number stretches of the classified cells and differ only on zero. `metrics-in-model` widens that one function to serve both, rather than adding a second walk; the change is small enough to land in the task, and the lens preview's tests prove it. The pairs use the shared set-aware rounding function the table uses, not a copy. The lens choice takes its dataset from the one simplification pass with nothing written, the call the redraw read's responder makes, not from a second reader of the cells.
3. **Removals.** The original beside the simplified on distinct values and significant digits could go, leaving one figure each; the product manager asked for the baseline. The state-change topic could go if the sidebar redrew only on settings notices, but then a re-apply pass that changes the data leaves the figures stale, which the October decision rejected. A rule for a lens the user set came out: the lens choice runs at the first activation, before any sidebar apply can reach the table, so no rule tells a chosen lens from a user's lens.
4. **Orphans.** None. Every new function has a reader: the module's functions in the content script, the topic in the sidebar, the rule in the lens choice. The October plan stays as a historical record with a status marker.
5. **Bounds.** The figures walk the cells one pass already walked: a native table's cells, a grid's visible cells. The redraw read's pass has no cell cap and a re-apply pass has the detection settings' `reapplyCellCap`, so the figures carry the same bounds as the pass they come from. The lens choice adds one read of the table's cells, once per registry entry, at the first activation: the cells the first simplification reads, under the same absence of a cell cap, and it rounds each number of the dataset once per lens. A first press therefore reads the cells twice, once for the lens choice and once for the simplification. The state-change topic publishes at most once per re-apply pass, and the re-apply observer already collapses a burst into one pass.
6. **Current behavior.** Checked against `main` at e418fb0: the shipped defaults hold `offsetTop` and `offsetOther` at -0.5 (`DR_DEFAULTS`); the lens control's stops include -0.25 and the sidebar applies at every stop; the sidebar has no "Lens metrics" section, and its "Advanced" disclosure follows the lens control; the redraw read answers the settings and the lens preview samples in one call; the application model publishes `state:settingsChanged` on every settings write and holds no figures; a table becomes active through the one `intent:activateTable` subscriber; a press makes one settings write, and tests in the controller's test piece check one settings notice per press. A scratch copy of the lens choice rule, run at the first simplification, selected -0.5 on every table of the extension suite and on every table of the manual test page, so no existing expected text changes.

## Dependency graph

```mermaid
flowchart TD
  t_lens_choice["lens-choice"]
  t_metrics_in_model["metrics-in-model"]
  t_metrics_module["metrics-module"]
  t_metrics_redraw["metrics-redraw"]
  t_metrics_widget["metrics-widget"]
  t_metrics_redraw --> t_lens_choice
  t_metrics_module --> t_metrics_in_model
  t_metrics_in_model --> t_metrics_redraw
  t_metrics_widget --> t_metrics_redraw
  t_metrics_module --> t_metrics_widget
```

# Sprint Log

Historical record, written by hand on 2026-12-12 from the issues, pull requests, workflow runs, and session logs. Times are UTC. Sprint dashboard: [#1050](https://github.com/ArieFisher/dynamic-rounding/issues/1050).

## Sprint dashboard

The final sprint dashboard, rebuilt in the form the sprint controller writes since [#1075](https://github.com/ArieFisher/dynamic-rounding/pull/1075) from the same facts. The sprint ran under the earlier form.

> [!TIP]
> **Complete**
>
> - 5 of 5 tasks done
> - 3h 56m elapsed, 2h 18m of it halted
> - 9 tries · 1h 40m agent time

```mermaid
flowchart TD
  t_lens_choice["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1048-lens-metrics-foundation/tasks/lens-choice.md'>lens-choice</a><br/>merged · #1064"]
  t_metrics_in_model["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1048-lens-metrics-foundation/tasks/metrics-in-model.md'>metrics-in-model</a><br/>merged · #1060"]
  t_metrics_module["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1048-lens-metrics-foundation/tasks/metrics-module.md'>metrics-module</a><br/>merged · #1051"]
  t_metrics_redraw["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1048-lens-metrics-foundation/tasks/metrics-redraw.md'>metrics-redraw</a><br/>merged · #1062"]
  t_metrics_widget["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1048-lens-metrics-foundation/tasks/metrics-widget.md'>metrics-widget</a><br/>merged · #1052"]
  t_metrics_redraw --> t_lens_choice
  t_metrics_module --> t_metrics_in_model
  t_metrics_in_model --> t_metrics_redraw
  t_metrics_widget --> t_metrics_redraw
  t_metrics_module --> t_metrics_widget
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_lens_choice,t_metrics_in_model,t_metrics_module,t_metrics_redraw,t_metrics_widget done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| metrics-module | merged · #1051 | 1 | 6m | Claude Code |
| metrics-in-model | merged · #1060 | 4 (3 failed) | 45m | opencode |
| metrics-widget | merged · #1052 | 1 | 5m | Claude Code |
| metrics-redraw | merged · #1062 | 2 | 26m | opencode |
| lens-choice | merged · #1064 | 1 | 15m | Claude Code |
| **Total** | 5 done | 9 (3 failed) | 1h 40m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort for tasks.

### Manual tests

- [ ] Load `docs/test-pages/test-tables-1.html` and follow section 45. Open the sidebar on section 45's table while it is off, move the lens control, and read the three figures. Press the table pillbox, read the figures at -0.5, move the lens control to -0.25, and read them again. (#1062)
- [ ] On section 23a, press both table pillboxes on, press "Write a new number", and check the three figures change. (#1062)
- [ ] Section 46: reload the page and right-click each table while it is off with the sidebar open. The lens control shows the stop the table's notes state. (#1064)

## Timeline

- 20:19 The plan merged ([#1048](https://github.com/ArieFisher/dynamic-rounding/pull/1048)). The sprint controller opened the sprint dashboard and started a run session for `metrics-module` on Claude Code.
- 20:26 `metrics-module` merged ([#1051](https://github.com/ArieFisher/dynamic-rounding/pull/1051)). The sprint controller started `metrics-widget` on Claude Code and `metrics-in-model` on opencode.
- 20:33 `metrics-widget` merged ([#1052](https://github.com/ArieFisher/dynamic-rounding/pull/1052)).
- 20:34 The first `metrics-in-model` try ended at the turn cap and published nothing. A second try started.
- 20:42 The second try committed its work, ended at the turn cap before it wrote its pull request text, and published nothing. A third try started.
- 20:47 The product manager opened [#1053](https://github.com/ArieFisher/dynamic-rounding/issues/1053) with changes to the sprint dashboard's text.
- 20:51 The third try ended at the turn cap and published nothing. The sprint controller halted the sprint with a stalled halt, [#1054](https://github.com/ArieFisher/dynamic-rounding/issues/1054).
- 23:10 [#1056](https://github.com/ArieFisher/dynamic-rounding/pull/1056) merged, which raised the turn cap from 80 to 120 and ended the halt. A fourth `metrics-in-model` try started, on opencode.
- 23:33 `metrics-in-model` merged ([#1060](https://github.com/ArieFisher/dynamic-rounding/pull/1060)). The sprint controller started `metrics-redraw` on opencode.
- 23:59 `metrics-redraw` merged ([#1062](https://github.com/ArieFisher/dynamic-rounding/pull/1062)). Three seconds later a second `metrics-redraw` try started, and at 00:01 it posted a no-change result on the plan's pull request. At 23:59:57 the sprint controller started `lens-choice` on Claude Code.
- 00:15 `lens-choice` merged ([#1064](https://github.com/ArieFisher/dynamic-rounding/pull/1064)). The sprint controller closed the sprint dashboard and started the version bump, which merged at 00:17 ([#1066](https://github.com/ArieFisher/dynamic-rounding/pull/1066)).

Totals: 3 hours 56 minutes from the plan's merge to the last task's merge, 2 hours 18 minutes of it halted. Nine tries: six published, three published nothing.

## Session lines

The line the publish job posted on each pull request, quoted:

- [#1051](https://github.com/ArieFisher/dynamic-rounding/pull/1051) `metrics-module`: 54 of 80 turns, 4 minutes, on `claude-opus-5-5` at medium effort.
- [#1052](https://github.com/ArieFisher/dynamic-rounding/pull/1052) `metrics-widget`: 57 of 80 turns, 4 minutes, on `claude-opus-5-5` at medium effort.
- [#1060](https://github.com/ArieFisher/dynamic-rounding/pull/1060) `metrics-in-model`: 155 of 120 turns, 20 minutes, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [#1062](https://github.com/ArieFisher/dynamic-rounding/pull/1062) `metrics-redraw`: 146 of 120 turns, 23 minutes, on `deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1017` at high effort.
- [#1064](https://github.com/ArieFisher/dynamic-rounding/pull/1064) `lens-choice`: 3 of 120 turns, 1 minute, on `claude-opus-5-5` at medium effort.

The three `metrics-in-model` tries that published nothing, and the second `metrics-redraw` try, published to no pull request, so they posted no session line. The turn counts above the cap carry the defect in [#1068](https://github.com/ArieFisher/dynamic-rounding/issues/1068), and the 1 minute on [#1064](https://github.com/ArieFisher/dynamic-rounding/pull/1064), whose workflow run lasted 15 minutes, carries the defect in [#1069](https://github.com/ArieFisher/dynamic-rounding/issues/1069).

## Lessons

1. **The opencode tries ran out of turns.** Each of the first three `metrics-in-model` tries, on opencode with DeepSeek V4.1 Flash at high effort, used all 80 turns. The two Claude Code tries before the halt used 54 and 57 turns on tasks of a similar size. Cost: three tries, about 24 minutes, and a halt. [#1056](https://github.com/ArieFisher/dynamic-rounding/pull/1056) raised the cap to 120.
2. **The publish step dropped finished work.** The second `metrics-in-model` try committed 9 files (+358, −36 lines), then reached the turn cap before it wrote its pull request text. The publish step publishes a run session's commits only with that text, so it published nothing. The sprint-session skill does not tell a session to write its pull request text before it runs out of turns.
3. **Each try starts again from `main`.** The second and third `metrics-in-model` tries both started from the same commit on `main`, so the third try redid the work the second had committed.
4. **The stalled halt named the wrong cause.** [#1054](https://github.com/ArieFisher/dynamic-rounding/issues/1054) gave an expired Claude sign-in or an empty DeepInfra balance as possible causes. The sessions ran and ended at the turn cap. The session workflow records a session that ends at the turn cap in its session statistics, and the halt text does not read it.
5. **A task stays on one agent.** All four `metrics-in-model` tries ran on opencode, so no try ran on Claude Code, which finished both other tasks before the halt. The sprint controller's header comment states this behavior as intended.
6. **The first opencode try ended with incoherent text.** Its last text invented a "user has interrupted" message, then refused to help. Nothing in the session's input held that text.
7. **The sprint dashboard did not show the halt.** The pass that halted left the dashboard as it stood, so its last version showed two failed tries, not the third try or the halt. [#1075](https://github.com/ArieFisher/dynamic-rounding/pull/1075) changed this.
8. **The sprint dashboard's text was hard to read.** [#1053](https://github.com/ArieFisher/dynamic-rounding/issues/1053) asked to move the legend, add headings, and explain or remove the line of session counts against their caps. [#1075](https://github.com/ArieFisher/dynamic-rounding/pull/1075) replaced the text.
9. **A finished task ran one more try.** The second `metrics-redraw` try started three seconds after [#1062](https://github.com/ArieFisher/dynamic-rounding/pull/1062) merged and ended with a no-change result. The cause was not checked.
