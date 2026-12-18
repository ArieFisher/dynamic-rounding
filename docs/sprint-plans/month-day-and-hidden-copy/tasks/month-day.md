---
id: month-day
branch_prefix: fix
depends_on: [hidden-copy]
plan_version: 1
---

## Goal

A month-day, a month name beside a day number with no year, never rounds on the extension, Sheets, or the plugin: "Nov 29", "29 Nov", "November 29", and "Nov 29th" stay as written at every granularity and under every switch, and the cell's other numbers round as they do today. This fixes the claude.ai capture of 2026-12-08, where "Nov 29" showed "Nov 30" and "Oct 26" showed "Oct 25".

`sprint.md` holds the decision and the design: the date reader reports each month-day as a masked range, beside the era-year read, reusing the month name and day patterns of the date shapes. A full date ("Nov 29, 2026") reads as a date, as today.

## Acceptance tests

- One case table in the extension's date reader tests reads "Nov 29", "29 Nov", "November 29", "Nov 29th", and "Sept 3" each as one month-day with its start and end, and reads "Nov 29, 2026", "Nov 2026", "Dec-8", and "29" as no month-day.
- Through the classification ladder under the shipped defaults, and again with dates at month and with the dates switch off, each month-day above stays as written, and "Due Nov 29, 12,345 units" becomes "Due Nov 29, 10,000 units". The test fails on `main`.
- The Sheets suite returns "Nov 29" and "29 Nov" unchanged from `ROUND_DYNAMIC`, and the plugin suite returns a markdown table cell holding "Nov 29" unchanged.
- A new section of `docs/test-pages/test-tables-1.html` holds a native table and a grid of month-days beside numbers that round, with tester's notes and an expected-value comment the test page check reads, and `node scripts/check-test-page.js <that section>` passes on both tables.
- The table that the plugin test prompt in `claude-code-plugin/README.md` makes the model write holds a month-day cell, with the expected text under the prompt.
- `docs/vocabulary.md` holds a month-day row, and its masked range row lists month-days. `js/CHANGELOG.md` holds an Unreleased entry stating that a month-day stays as written.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
