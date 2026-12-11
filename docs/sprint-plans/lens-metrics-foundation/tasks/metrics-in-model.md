---
id: metrics-in-model
branch_prefix: feature
depends_on: [metrics-module]
plan_version: 1
---

## Goal

The application model holds the active table's lens metrics, and none for a table that is not active: the figures the metrics module returns for the table's dataset under the table's live table settings, whether the table is on or off. The content script computes them from two passes that already run, with no walk of their own: the redraw read's pass that writes nothing, and a re-apply pass on the active table. The dataset is every number stretch the table rounds, zero included; each simplified value comes from the shared set-aware rounding function under the table's offsets, max magnitude, and `num_top`.

The event bus's topic list gains one state-change topic that carries the active table's lens metrics as plain-value data to the extension's pages. The application model publishes it when a re-apply pass changes the active table's figures, and not for a redraw read, whose answer already carries them. The redraw read's answer carries the active table's figures, and null with no active table or an empty dataset. The lens preview's pool and the dataset come from one function, not two.

## Acceptance tests

- `node chrome-extension/tests.js` passes and holds tests that:
  - after a settings write to the active table while it is off, the next redraw read's answer carries the figures for the new lens, and no state-change topic for the figures published;
  - after a re-apply pass that changes a number in a table that is on, the application model holds the figures for the new data, and the state-change topic published once for the burst;
  - with `offset_top` and `offset_other` apart, a number in the other band enters the pairs rounded under `offset_other`, a test that fails when every number rounds under `offset_top`;
  - a zero in a cell with words joins the dataset with one significant digit;
  - the redraw read's answer carries the figures for the active table, and null with no active table and for a table whose dataset is empty;
  - a re-apply pass on a table that is not active publishes no state-change topic, and after a table switch the application model holds the figures of the new active table alone.
- The lens preview's existing tests pass unchanged.
- `docs/vocabulary.md` records the new topic where the vocabulary lists topics' behavior, `chrome-extension/README.md` states where the figures live, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
