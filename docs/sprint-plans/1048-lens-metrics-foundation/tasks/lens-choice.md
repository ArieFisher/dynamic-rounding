---
id: lens-choice
branch_prefix: feature
depends_on: [metrics-redraw]
plan_version: 1
---

## Goal

When a table first becomes active since it registered, the content script runs the lens choice. It reads the table's dataset and max magnitude through the one simplification pass, with nothing written, computes the lens metrics with `offset_top` and `offset_other` both at -0.5 and both at -0.25, and applies the lens choice rule from the metrics module. The application model stores the result as the table's starting lens: every read of the table settings returns it, and the model publishes no settings notice for it.

The redraw read the sidebar sends on activation answers the starting lens, so the lens control shows it on a table that is off. The first simplification rounds at it. A press makes one settings write, the on/off value, and sends one settings notice.

The lens choice runs once per registry entry: a second activation, a toggle off and on, and a change to the table's data keep the lens the table holds; a sidebar apply replaces the lens as it does today; a table that registers fresh runs the lens choice again when it next becomes active. `docs/sprint-plans/1048-lens-metrics-foundation/sprint.md` holds the rule, its edge cases, and the worked datasets.

## Acceptance tests

- `node chrome-extension/tests.js` passes and holds tests that:
  - each worked dataset of the sprint's Design, as a native table and as a grid, simplifies at the lens the Design's table lists on a table pillbox press under the shipped defaults, in one comparison test per dataset;
  - after a right-click on a table that is off, the redraw read's answer holds the chosen offsets, and the table shows its originals;
  - a first press sends exactly one settings notice, with the source 'page' and the chosen offsets, and the activation before it sends none;
  - the first simplification writes each changed cell once, at the chosen lens;
  - a sidebar apply at another lens holds through the next toggle off and on;
  - a second activation after the page changes the table's data keeps the lens; a table that registers fresh runs the lens choice again.
- Every existing test whose expected value changes because of the lens choice states the new value, with no test removed or skipped.
- The manual test page gains one section with one native table per worked dataset, its tester's notes stating the text each table shows after a press and the stop the lens control shows after a right-click on the table while it is off. `node scripts/check-test-page.js` passes on that section and on every section whose expected-value comment expects the shipped defaults, with each changed expectation updated in the same branch.
- `docs/vocabulary.md`'s lens choice row no longer reads "Not built yet", its table settings row states the starting lens, the living documents that state -0.5 as the extension's lens for a table with no settings state the lens choice, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
