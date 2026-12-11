---
plan_version: 1
---

# Sprint: lens metrics foundation

## Intent

The sidebar gives the user no figure for what a lens does to the active table. The user moves the lens control and reads the lens preview's few samples, with no measure of how far the simplified table sits from the original or how much easier it is to read. The extension also simplifies every table at one shipped lens, -0.5, even when the finer lens of -0.25 would hold the same small count of digits and sit much closer to the originals.

Once this sprint merges, in the Chrome extension:

- The sidebar shows the three lens metrics for the active table, in a "Lens metrics" section that is open by default, below the lens control and above "Advanced": rounding error, distinct values (original beside simplified), and significant digits (original beside simplified).
- The figures change when the lens control moves, when another table setting changes, and when the page changes the data of a table that is on.
- At a table's first simplification, the content script runs the lens choice on the dataset and simplifies the table at -0.25 or at -0.5, as the lens choice rule states. The lens control shows the lens the table holds.

## Out of this sprint

- The capture carrying the lens metrics. The October plan in `docs/sprint-plans/lens-metrics.md` held it; a later change adds it once the figures exist.
- A Sheets or Python copy of the metrics module or the lens choice. Both platforms keep -0.5 as their default offset. The product manager scoped this sprint to the extension.
- The plugin. It reads the extension's settings contract, so it keeps the shipped -0.5 lens and shows no figures. The lens choice runs in the content script, which the plugin does not load.
- Crowding, in any display.
- The sidebar reading a virtualized grid's frozen max magnitude, which the lens preview lacks today too.

## Decisions

The product manager's choices on 2026-12-11:

- **This sprint replaces the October plan.** `docs/sprint-plans/lens-metrics.md` was approved on 2026-10-19 and never built, and its account of the code no longer holds: the lens preview's samples now arrive on the redraw read, not on a request of their own. It gains a status marker pointing here.
- **The lens choice runs once per registry entry, at the table's first simplification, and never replaces a lens the user set.** It reads the same dataset and the same max magnitude as that first simplification. A table whose lens a sidebar apply has written keeps that lens. A table that registers fresh runs the lens choice again at its next first simplification. Rejected: running it again on every change to the data, which can move the lens while the user reads the table.
- **The figures use the vocabulary's terms,** "rounding error", "distinct values", and "significant digits", not RRE, DV, and NSD. Distinct values and significant digits show the original beside the simplified, e.g. "9 → 5" and "7.0 → 1.7". Rounding error shows one decimal place as a percentage.

These follow from rules already on `main` or decided on 2026-10-19, and need no new decision:

- **The dataset is every number the table rounds under its live table settings.** Excluded cells, dates, times, and identifier shapes stay out, as they stay out of the rounding. A zero joins it, with one significant digit and no rounding error.
- **The pairs use the table's own band rule.** Each simplified value is the value the shared set-aware rounding function returns under the lens, the dataset's max magnitude, and the table's `num_top`, so the figures describe the rounding the table shows.
- **An empty dataset, or an unbound sidebar, shows blank figures,** as the lens preview is blank.

## Design

### Task order

1. **`metrics-module`** defines the interface every later task builds against: pure functions from a list of pairs to the three figures, and the lens choice rule as a pure function of two metrics records. It reads no page, no settings, and no bus, so a later Sheets or Python copy runs the same case table.
2. **`metrics-in-model`** and **`metrics-widget`** run in parallel. The first makes the application model hold each table's lens metrics and adds one state-change topic for them; it edits the content script and the application model. The second draws the "Lens metrics" section from a metrics record a test supplies; it edits the sidebar alone. The only file both can touch is the vocabulary, and the sprint's conflict mode settles a collision there.
3. **`metrics-redraw`** joins them: the sidebar reads the figures on the redraw read and redraws them on the state-change topic. It adds the manual test page section for the figures.
4. **`lens-choice`** runs last, so its effect shows in a sidebar that already redraws its figures.

### The model holds the figures; the sidebar draws them

The lens control writes the table settings at every stop it reaches (`setThumbValue` in the sidebar calls the apply), so figures held in the application model follow the lens control with no sidebar-side computation. The sidebar then holds no copy of the dataset and loads no metrics code. Rejected: the October design, in which the sidebar received every number in the dataset and computed the figures itself. It moved the dataset across contexts on every redraw and held a second account of the table's band rule in the sidebar.

The content script computes the figures from a simplification pass that already runs where one runs: the first simplification, a re-apply pass, or the redraw read's pass that writes nothing. A table that is off runs no pass on a settings write, so the `metrics-in-model` session determines where its figures come from, with no second walk over the cells where a pass already ran.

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

### Where the lens choice writes

The lens choice writes its lens into the table settings through the application model's one settings write, with the source 'page', so the settings notice carries it to the lens control and the table pillbox view as it carries every other page write. The table's first visible result is at the chosen lens: the extension never shows a -0.5 result and then rewrites it.

## Simplicity

Counts are estimates from reading the content script, the application model, the event bus, and the sidebar at `main` e418fb0, not measured.

1. **Size.** The code grows; nothing comes out. Additions, each against its requirement: the metrics module, about 60 code lines and 10 comment lines, and the lens choice rule, about 15 code lines (the figures and the rule); about 30 code lines in the content script and the application model, and one topic on the event bus's list (the model holds the figures); about 25 lines of markup and style and 30 code lines in the sidebar (the "Lens metrics" section); about 15 code lines in the sidebar (the redraw); about 30 code lines in the content script (the lens choice). Tests and two manual test page sections add the rest.
2. **Duplicates.** The lens preview's pool (`numericPreviewCells` in the content script) and the metrics' dataset both read the number stretches of the classified cells and differ only on zero. `metrics-in-model` widens that one function to serve both, rather than adding a second walk; the change is small enough to land in the task, and the lens preview's tests prove it. The pairs use the shared set-aware rounding function the table uses, not a copy. The lens choice reads the dataset of the first simplification's own classification, not a second classification.
3. **Removals.** The original beside the simplified on distinct values and significant digits could go, leaving one figure each; the product manager asked for the baseline. The state-change topic could go if the sidebar redrew only on settings notices, but then a re-apply pass that changes the data leaves the figures stale, which the October decision rejected.
4. **Orphans.** None. Every new function has a reader: the module's functions in the content script, the topic in the sidebar, the rule in the lens choice. The October plan stays as a historical record with a status marker.
5. **Bounds.** The figures walk the cells one pass already walked: a native table's cells, a grid's visible cells. The first simplification has no cell cap and a re-apply pass has the detection settings' `reapplyCellCap`, so the figures carry the same bounds as the pass they ride on. The lens choice rounds each number of the dataset twice more, once per lens, at the first simplification alone. The state-change topic publishes at most once per settings write and once per re-apply pass, and the re-apply observer already collapses a burst into one pass.
6. **Current behavior.** Checked against `main` at e418fb0: the shipped defaults hold `offsetTop` and `offsetOther` at -0.5 (`DR_DEFAULTS`); the lens control's stops include -0.25 and the sidebar applies at every stop; the sidebar has no "Lens metrics" section, and its "Advanced" disclosure follows the lens control; the redraw read answers the settings and the lens preview samples in one call; the application model publishes `state:settingsChanged` on every settings write and holds no figures.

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
