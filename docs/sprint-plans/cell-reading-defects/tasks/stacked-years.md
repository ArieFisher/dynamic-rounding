---
id: stacked-years
branch_prefix: fix
depends_on: [test-page-expectations]
area: cell-reading
plan_version: 1
---

## Goal

A cell whose every non-blank line is a bare year reads each line as a year, so "2024" above "2025" stays as written on both table kinds of the extension, as a lone "2024" does. Sheets takes the rule through the shared date reader. The plugin takes it in the `plugin-line-break` task, because a markdown cell holds no line break. Fixes [#620](https://github.com/ArieFisher/dynamic-rounding/issues/620).

`sprint.md` holds the decision and the design:

- The date reader's bare-year rule widens from the whole text to each line of a text whose every non-blank line is a bare year. The placement step does not change.
- Outside the rule, each rounding as today: a year under a label line ("Units" above "2020"), a year beside a year outside 1900 to 2099 ("2024" above "2100"), a year inside words ("FY 2024"), a year range on one line ("2024-2025"), and a year range whose dash ends its first line ("2024–" above "2025").
- Two extension tests state the defect as their expected result: years on separate lines on a grid round "as on a native table", and the lens preview samples of that grid hold 2024 and 2025. Reverse both; do not add tests beside them.
- In Sheets, "2024" above "2025" stays as written before and after the change. The one stacked form whose Sheets result changes is a year with a footnote marker on each line ("2024*" above "2025*"), and the changelog entry states that form.

The change is the date reader and the comments that state its bare-year rule, its tests on each platform, the rebuilt Sheets and plugin libraries, the line of `chrome-extension/README.md` that states that a year above a year rounds, the bare-year example in `js/README.md`, a new bare year row in `docs/vocabulary.md`, the changelog's Unreleased section, and one row on each table of section 25 of the manual test page.

## Acceptance tests

- One case table in the extension's date reader tests reads "2024\n2025", "2024\n\n2025", "1999\n2000\n2001", and "2024*\n2025*" as one bare year per line, each with its start and end, and reads "Units\n2020", "2024\n2100", "FY 2024", "2024-2025", and "2024–\n2025" as no bare year; it fails on `main` for the stacked cases.
- An extension test of a native table and a grid whose cell holds "2024" and "2025" in two text pieces finds the cell unchanged after simplification under the shipped defaults, and both tables show the same text. The grid test that expected "2,000" and "2,000" expects "2024" and "2025", and the lens preview samples of that grid hold neither year.
- At decade granularity, a stacked-year cell becomes one decade per line, as a lone year does under the same setting.
- The Sheets suite returns "2024\n2025" unchanged, as on `main`, and returns "2024*\n2025*" unchanged, which fails on `main`.
- Section 25 of `docs/test-pages/test-tables-1.html` holds a row of two years, one per line, on both its native table and its grid, with its tester's notes stating that the years stay as written and that a failure shows "2,000" above "2,000", and its expected-value comment holds the line `2024 2025 -> 2024 2025`. `node scripts/check-test-page.js 25` passes on both tables.
- `chrome-extension/README.md` states that a year above a year stays as written and holds no pointer to #620, and `docs/vocabulary.md` holds a bare year row with both forms of the rule.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
