---
id: trailing-period
branch_prefix: fix
depends_on: [test-page-expectations]
area: cell-reading
plan_version: 1
---

## Goal

A pure cell that ends in a period keeps the period and every sign before it on every platform that shares the classification ladder: "45%." stays "45%.", "1,234 kr." becomes "1,000 kr.", "1,234 €." becomes "1,000 €.", "$1,234." becomes "$1,000.", and "1,234." becomes "1,000.". The same holds when a bracket or whitespace follows the period: "(45%.)" stays "(45%.)", and a markdown cell written `| 45%. |` keeps its sign. An identifier followed by a final period stays as written, as it does without the period. Fixes [#798](https://github.com/ArieFisher/dynamic-rounding/issues/798).

`sprint.md` holds the three decisions and the design:

- The trailing run that the number span and the identifier reader's cell-fill test read holds at most one period, with format marks and a closing bracket on either side of it. The test of whether a sign touches a number's digits keeps the run with no period. Both runs are built from the one list of marks, and the write-back takes no special case.
- The test for a sign inside a number span has no case left but a sign after a leading period (".$5"), which the third decision leaves to round. Remove that test and its comment.
- One extension test states the defect as its expected result: "45%." with the percent switch on becomes "45". Reverse that test; do not add a second one beside it.

The change is the shared library, its tests on each platform, the rebuilt Sheets and plugin libraries, the number span and identifier shape rows of `docs/vocabulary.md`, the changelog's Unreleased section, and one row on the manual test page.

## Acceptance tests

- One case table in the extension's number tests gives the number span and the written text for "45%.", "1,234 kr.", "1,234 €.", "$1,234.", "1,234.", "(1,234).", "-45%.", "(45%.)", "(1,234 kr.)", and " 45%. " with a space on each side, each with its period and its sign kept; it fails on `main`.
- With the currency switch off, "1,234 kr.", "1,234 €.", and "(1,234 kr.)" stay as written; with the percent switch off, "45%." and "(45%.)" stay as written.
- "416 555 1234.", "978-0-306-40615-7.", and "2024 12." stay as written, which fails on `main`, and "416-555-1234." stays as written, as on `main`.
- Each end of "12–18%." and "$1,230–1,870." rounds with its sign and period kept, as on `main`: "10–20%." and "$1,000–2,000.".
- A period that ends a sentence joins no number to the next amount's sign, as on `main`: "Rate 1.25. $5 fee" becomes "Rate 1.5. $5 fee", and with the currency switch off "Room 1234. $5 off" becomes "Room 1,000. $5 off".
- The extension test that expected "45" for "45%." with the percent switch on expects "45%.".
- The Sheets suite returns "1,000 kr." for `ROUND_DYNAMIC("1,234 kr.")`, "45%." for `ROUND_DYNAMIC("45%.")`, and "416 555 1234." for `ROUND_DYNAMIC("416 555 1234.")`. The plugin suite, on a markdown table whose cells hold a space on each side, writes `| 45%. |` for `| 45%. |` and `| 1,000 kr. |` for `| 1,234 kr. |`.
- Section 2 of `docs/test-pages/test-tables-1.html` holds one row of four cells, "45%.", "1,234 kr.", "(45%.)", and "416 555 1234.", with its tester's notes stating the expected text and that a failure shows "45", "1,000", "(45)", and "400 550 1,000.". Its expected-value comment holds one line for each: `45%. -> 45%.`, `1,234 kr. -> 1,000 kr.`, `(45%.) -> (45%.)`, and `416 555 1234. -> 416 555 1234.`. `node scripts/check-test-page.js 2` passes.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
