---
id: seal-number-files
branch_prefix: refactor
depends_on: [seal-check]
agent: claude
plan_version: 1
---

## Goal

`core/rounding.js`, `core/reader.js`, `core/settings.js`, `core/write-back.js`, and `lib/dr-number/metrics.js` are sealed files, with the package objects "Names" in `sprint.md` lists. Every caller reads them through those objects: the other core files, the content scripts, the sidebar, and the Sheets entry source.

`lib/dr-number/index.js`, its manifest entry, and the tests that compare it with its sources are gone, and no text names `DR_NUMBER` except historical records.

The Sheets README links to the currency list, and a Sheets test finds the list by its line in the source. Both still hold.

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- A search for `DR_NUMBER` as a whole word finds it only in historical records.
- The sidebar loads and draws its lens preview in the suite with the sealed files.
