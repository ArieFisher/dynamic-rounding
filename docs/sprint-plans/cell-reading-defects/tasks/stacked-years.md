---
id: stacked-years
branch_prefix: fix
depends_on: [test-page-expectations]
area: shared-library
plan_version: 1
---

## Goal

A cell whose every non-blank line is a bare year reads each line as a year, so "2024" above "2025" stays as written on both table kinds of the extension, as a lone "2024" does, and on every other platform that shares the date reader. Fixes [#620](https://github.com/ArieFisher/dynamic-rounding/issues/620).

`sprint.md` holds the decision and the design: the date reader's bare-year rule widens from the whole text to each line of a text whose every non-blank line is a bare year; the placement step does not change. A year under a label line ("Units" above "2020"), a year inside words ("FY 2024"), and a year range on one line ("2024-2025") stay outside the rule. The change is the date reader, its tests on each platform, the rebuilt Sheets and plugin libraries, the bare-year example in `js/README.md`, the changelog's Unreleased section, and one row on the manual test page.

## Acceptance tests

- One case table in the extension's date reader tests reads "2024\n2025", "2024\n\n2025", and "1999\n2000\n2001" as one bare year per line, each with its start and end, and reads "Units\n2020", "FY 2024", and "2024-2025" as no bare year; it fails on `main` for the stacked cases.
- An extension test of a native table and a grid whose cell holds "2024" and "2025" in two text pieces finds the cell unchanged after simplification under the shipped defaults, and both tables show the same text.
- At decade granularity, a stacked-year cell becomes one decade per line, as a lone year does under the same setting.
- The Sheets suite returns "2024\n2025" unchanged and the plugin suite holds the same cell text as written.
- Section 25 of `docs/test-pages/test-tables-1.html` holds a row of two years, one per line, on both its native table and its grid, with its tester's notes stating that the years stay as written and that a failure shows "2,000" above "2,000", and its expected-value comment holds the line `2024 2025 -> 2024 2025`. `node scripts/check-test-page.js 25` passes on both tables.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
