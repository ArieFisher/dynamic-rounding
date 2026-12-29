---
id: seal-text-files
branch_prefix: refactor
depends_on: [seal-number-files]
agent: claude
plan_version: 1
---

## Goal

`core/numbers-in-text.js`, `core/dates.js`, and `core/identifiers.js` are sealed files, with the package objects "Names" in `sprint.md` lists. Every caller reads them through those objects, the redaction code included.

These three hold most of the core's names, and most of them are patterns that one file builds as it loads from patterns an earlier file declares.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The load order in the manifest and in the built libraries is unchanged for these files.
