---
id: lens-choice
branch_prefix: feature
depends_on: [metrics-redraw]
plan_version: 1
---

## Goal

At a table's first simplification since it registered, the content script runs the lens choice on that simplification's dataset and max magnitude: it computes the lens metrics with `offset_top` and `offset_other` both at -0.5 and both at -0.25, applies the lens choice rule from the metrics module, and writes the lens into the table settings through the application model's settings write, with the source 'page'. The table's first visible result is at that lens. The lens control and the "Lens metrics" section show it through the settings notice.

The lens choice does not run on a table whose lens a sidebar apply has written, and it runs once per registry entry: a toggle off and on keeps the lens the table holds, and a table that registers fresh runs it again at its next first simplification. `docs/sprint-plans/lens-metrics-foundation/sprint.md` holds the rule, its edge cases, and the worked datasets.

## Acceptance tests

- `node chrome-extension/tests.js` passes and holds tests that:
  - each worked dataset of the sprint's Design, as a native table and as a grid, simplifies at the lens the Design's table lists on a table pillbox press under the shipped defaults, in one comparison test per dataset;
  - the first simplification writes each changed cell once, at the chosen lens;
  - a table whose lens the sidebar applied keeps that lens on its first press;
  - a toggle off and on keeps the chosen lens; a table that registers fresh runs the lens choice again;
  - the settings notice after the lens choice carries the chosen offsets with the source 'page'.
- Every existing test whose expected text changes because the lens choice sets -0.25 on its table states that in its expected value, with no test removed or skipped.
- The manual test page gains one section with one native table per worked dataset, its tester's notes stating the lens each simplifies at, and `node scripts/check-test-page.js` passes on that section and on every section whose expected-value comment expects the shipped defaults, with each changed expectation updated in the same branch.
- `docs/vocabulary.md`'s lens choice row no longer reads "Not built yet", the living documents that state -0.5 as the extension's lens at first simplification state the lens choice, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
