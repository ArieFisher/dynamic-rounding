---
id: named-month-punctuation-surfaces
branch_prefix: fix
depends_on: [named-month-punctuation]
plan_version: 2
---

## Goal

Each platform that reads dates through the shared date reader shows the new reading end to end: the extension on a native table and a grid, the Sheets library, and the plugin. The task adds those tests, the changelog entry, and the living-document updates the reader's change invalidates.

## Acceptance tests

- In the extension, the cell "8-Dec-2026 9:00:00 AM" under the shipped defaults becomes "2026 9:00:00 AM", on a native table and a grid alike, in one comparison test.
- `ROUND_DYNAMIC("8-Dec-2026 9:00:00 AM")` returns "8-Dec-2026 9:00:00 AM" in the Sheets suite (the Sheets defaults leave dates as written, so the year never rounds as a number), and in the plugin suite a markdown table cell "8-Dec-2026 9:00:00 AM" becomes "2026 9:00:00 AM".
- `js/CHANGELOG.md` holds an Unreleased entry with a Before and After line for `ROUND_DYNAMIC("8-Dec-2026")`, and `node js/doc-tests.js` passes.
- `docs/vocabulary.md`, `docs/design.md`, and `docs/capability-map.md` hold no text that describes named-month dates as needing spaces; `docs/table-kind-pairs.md` is checked and changed only if the rule reaches it.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
