---
id: metrics-redraw
branch_prefix: feature
depends_on: [metrics-in-model, metrics-widget]
plan_version: 1
---

## Goal

The sidebar shows the active table's lens metrics in the "Lens metrics" section at every moment the sidebar redraws, and when they change. It draws the figures from the redraw read's answer (on opening, on each activation or table switch, on every settings notice, and when the active table's registry entry is discarded), and it subscribes to the lens metrics state-change topic and redraws the section from each message. An unbound sidebar shows blank values.

The manual test page gains one section: a native table of numbers whose figures at -0.5 and at -0.25 its tester's notes state, so a tester moves the lens control and reads each figure. A failure reads as a figure that differs from the stated one, or a section that stays blank on a bound table.

## Acceptance tests

- `node chrome-extension/tests.js` passes and holds tests that:
  - a redraw read answer holding figures draws them in the section, and one holding null draws blank values;
  - a message on the lens metrics state-change topic redraws the section with no redraw read;
  - an unbound sidebar shows blank values.
- `node scripts/check-test-page.js <the new section>` passes, the new section holds its tester's notes and an expected-value comment, and the manual test page's other sections are unchanged.
- `docs/vocabulary.md`'s lens metrics row no longer reads "Not built yet", `chrome-extension/README.md` and `docs/design.md` state the figures' path from the application model to the sidebar, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
