---
id: named-month-punctuation
branch_prefix: fix
plan_version: 2
---

## Goal

The shared date reader reads a named-month date whose parts a hyphen, a slash, or a dot separates, the same mark twice, in both orders, with a four-digit or a two-digit year: "8-Dec-2026", "Dec-8-2026", "8/Dec/26", "Dec.8.2026". A year inside such a date never rounds as a number.

`sprint.md` holds the decisions and the design: widen the two named-month shapes rather than add parallel ones, and move the two-digit-year pivot into one function that the all-numeric shape and the widened shapes call. A date that mixes marks, a month name and a year alone with punctuation, and a space-separated two-digit year stay outside the shapes. The change is the date reader, its tests, and the rebuilt Sheets and plugin libraries; the later tasks cover the surfaces, the documents, and the test page.

## Acceptance tests

- One case table in the extension's date reader tests reads each form of the Intent in `sprint.md` (both orders, each mark, both year lengths) and gives its year, month, and day cut; "8-Dec/2026", "Dec-2026", and "8 Dec 26" read as no date; "45-Dec-2026" reads as an impossible date.
- One case table rounds each form at month, quarter, and year granularity: "8-Dec-2026" becomes "Dec-2026", "Q4 2026", and "2026"; "8-Dec-26" becomes "2026" at year granularity; "Dec-8-1999" becomes "Dec-1999" at month granularity.
- The existing all-numeric date tests pass unchanged, so the moved pivot keeps "03/04/49" in 2049 and "03/04/50" in 1950.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
