---
id: redacted-seed
branch_prefix: feature
area: capture
plan_version: 1
---

## Goal

A redacted capture holds a redacted seed: the subject's markup, built by a bounded walk and never copied, so a synthetic regression fixture can be rebuilt from it. The walk keeps:

- tag names from the redaction shape's element record; any other tag becomes one placeholder tag;
- the attributes `role`, `colspan`, `rowspan`, `scope`, `aria-colspan`, `aria-rowspan`, `aria-hidden`, and `hidden`, and no other;
- the extension's own marker classes and the vendor grid classes the detection settings list, and no other class;
- each text as redacted text.

For a spot with no registered table, the subject of the seed is the nearest element above the right-clicked element that is a native table or carries a grid or table role, within the clip walk's cap; with none, the seed is null. The redaction shape lists the seed at a new `shapeVersion`. Above the character cap, the seed drops before the cells. Constant in the redaction file: `REDACTED_SEED_ELEMENT_CAP` (2,000).

`sprint.md`, "The seed reads the lists the extension already holds", holds the reason for the lists.

## Acceptance tests

- The walk builds markup and copies none: a test places one marker string in a text, an attribute value, a class name, a tag name, and a comment, and the seed holds it nowhere.
- Above 2,000 elements the seed is null with the reason.
- A capture above the character cap drops its seed and keeps its cells, and records the absence.
- A seed built from a registered native table and from a registered grid, loaded into the suite's fake page, registers as the same table kind with the same row and column counts.
- A right-click on a spot with no registered table, inside a grid, gives a seed of that grid; on a spot with no table above it, a null seed.
- The redacted seed row of `docs/vocabulary.md` states the limit that a table whose only values were month-name dates may fail the data test once redacted; the "Feedback mode" section of `docs/design.md` states the rule with its reason.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
