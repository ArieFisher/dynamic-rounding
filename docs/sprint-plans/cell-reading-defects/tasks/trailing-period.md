---
id: trailing-period
branch_prefix: fix
area: shared-library
plan_version: 1
---

## Goal

A pure cell that ends in a period keeps the period and every sign before it on every platform that shares the classification ladder: "45%." stays "45%.", "1,234 kr." becomes "1,000 kr.", "1,234 €." becomes "1,000 €.", "$1,234." becomes "$1,000.", and "1,234." becomes "1,000.". Fixes [#798](https://github.com/ArieFisher/dynamic-rounding/issues/798).

`sprint.md` holds the decision and the design: the pure cell's trailing run ends in one optional period, in the one shared pattern the number span, the identifier reader, and the range pattern read, with no special case in the write-back. The change is the shared library, its tests on each platform, the rebuilt Sheets and plugin libraries, the number span row of `docs/vocabulary.md`, the changelog's Unreleased section, and two cells on the manual test page.

## Acceptance tests

- One case table in the extension's number tests gives the number span and the written text for "45%.", "1,234 kr.", "1,234 €.", "$1,234.", "1,234.", "(1,234).", and "-45%.", each with the period kept; it fails on `main`.
- The same table holds "416-555-1234." as written and rounds each end of "12–18%." and "$1,230–1,870." with its sign and period kept, as on `main`.
- The Sheets suite returns "1,000 kr." for `ROUND_DYNAMIC("1,234 kr.")` and "45%." for `ROUND_DYNAMIC("45%.")`, and the plugin suite writes the same text for a markdown table cell holding each.
- Section 2 of `docs/test-pages/test-tables-1.html` holds "45%." and "1,234 kr." on its table, with its tester's notes stating the expected text. The test page check passes on section 2 in a headless browser; when the session cannot run one, the pull request's `## Manual tests` lists the check.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
