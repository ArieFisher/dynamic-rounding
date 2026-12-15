---
id: capture-lens-metrics
branch_prefix: feature
depends_on: [seed-without-nulls]
plan_version: 1
---

## Goal

A capture holds the metrics record of its subject under the lens of the subject's own table settings, computed by the content script when it answers the capture ([#560](https://github.com/ArieFisher/dynamic-rounding/issues/560), path 1 and path A). Every trigger carries it: the sidebar submit, the menu submit, and a placement fault, for a subject that is the active table or not, on or off. A capture with no subject holds null. The capture holds the record alone, never the pairs. `sprint.md` holds the decisions under "The capture".

The content script builds the record with the code that builds the active table's lens metrics today, called for the subject table and its table settings; it adds no second way to build the pairs. The redaction shape gains the field, with a kind that holds numbers and nulls alone, and its version goes up by one above the version `seed-without-nulls` sets. The capture state row in `docs/vocabulary.md`, the capture row if its field list changes, and the Feedback mode section of `docs/design.md` state the new field.

The pull request closes #560.

## Acceptance tests

- A case table in the capture tests, one row per trigger: the capture of a registered table whose numbers are 4,236,000, 983,321, and 52,480 under the shipped defaults holds the metrics record that the number library returns for those values under the same table settings; the row for a table that is off holds the same record; a capture with no subject holds null.
- A case in the capture tests: the capture of a table that is not the active table holds that table's record, not the active table's.
- A case in the redaction tests: a metrics record field that holds text or an object outside its kind reads as null in the capture; the redaction shape's version is one above the version on `main` when this task starts, and the digest row matches.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
