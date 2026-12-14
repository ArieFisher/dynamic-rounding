---
id: canon-docs
branch_prefix: docs
plan_version: 1
---

## Goal

Three living documents state what the code does and what the design holds. `sprint.md` holds the decisions under "Documents".

- **Nests** ([#614](https://github.com/ArieFisher/dynamic-rounding/issues/614)). The "qualifying element", "nest", and "chain root" rows of `docs/vocabulary.md` state the rule the "containment chain" row and the detection code follow: a qualifying element that a cell separates from every qualifying element above it is the chain root of a nest of its own; one with a qualifying element between it and the cell belongs to that element's nest. The "qualifying element" row's count of guards matches the guards it lists.
- **Dependency direction** ([#696](https://github.com/ArieFisher/dynamic-rounding/issues/696)). "The parts" in `docs/design.md` holds one rule that names the dependency inversion principle as the design applies it: the core holds the interfaces, the cell list and the settings contract, and the input adapters, the output writers, and the ports depend on them, never the reverse; with its reason, in the form of the section's other rules. It points to the existing rules it generalizes rather than restating them.
- **Modal dialogs** ([#753](https://github.com/ArieFisher/dynamic-rounding/issues/753), path 2). "Where the table pillbox sits" in `chrome-extension/README.md` states that a table inside a modal dialog shows no table pillbox a reader can press while the dialog is open, because the browser draws the dialog above the page body where the table pillbox sits, and that the right-click menu reaches such a table.

The pull request closes #614, #696, and #753.

## Acceptance tests

- `grep -n "is the root of a nest of its own" docs/vocabulary.md` finds no row that states it without the condition above.
- `docs/design.md` holds the phrase "dependency inversion" once, in "The parts".
- `chrome-extension/README.md` holds the modal dialog sentence under "Where the table pillbox sits".
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
