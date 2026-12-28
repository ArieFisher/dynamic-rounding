---
id: number-before-underscore
branch_prefix: fix
plan_version: 1
---

## Goal

A number with an underscore right after it stays as written on every platform, as a number right after an underscore already does. The cell's other numbers still round. `sprint.md` holds the reasoning under "Underscores" and the accepted cost under "Decisions".

The change sits in the shared number pattern, so Google Sheets, the extension, and the plugin all take it. Python already leaves this text alone. The pull request closes [#1300](https://github.com/ArieFisher/dynamic-rounding/issues/1300).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table gives the result at the default offset: "2024_01", "12_345", "12345_east", "1,234_x", "$1,234.50_x", "12 345_east", and "order_12345" stay as written; "5,678 and 12345_east" becomes "5,500 and 12345_east"; "12345 _x" becomes "10,000 _x".
- The Sheets suite and the plugin suite each hold at least one of the cases.
- The scan of a cell that holds 100,000 digits and then an underscore ends within 100 ms.
- The one existing assertion that changes is the "identifier end" case for "Rate 416-555-1234_ and 12,345", which becomes "Rate 400-550-1234_ and 10,000".
- Section 6 of the manual test page holds a row with such a label, and its expected values and tester's notes cover it.
- The comment on the number pattern states the rule for both sides of an underscore. `js/README.md`, the extension's README, and the changelog's Unreleased section state the new behavior.

A label with a hyphen, such as "2024-01_x", still changes, because "2024" has no underscore after it. That case is out of scope.
