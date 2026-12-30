---
id: numbers-in-text
branch_prefix: fix
plan_version: 1
---

## Goal

Two shapes of number in text give the right result in Google Sheets, the extension, and the plugin. `sprint.md` holds the choices under "Decisions" and the reasoning under "Numbers in text".

- A space-grouped number of three or more groups stays as written right after an underscore, "@", a dot, or a comma, as it already does right after a letter.
- With the currency switch off, both numbers of a hyphen range stay when the first one is a bracketed currency amount.

The pull request closes [#1310](https://github.com/ArieFisher/dynamic-rounding/issues/1310) and [#1368](https://github.com/ArieFisher/dynamic-rounding/issues/1368).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table gives the result at the default offset. These stay as written: "order_1 234 567", "@1 234 567", "v.1 234 567", "x,1 234 567", "order_1 234 567 890", "order_1 234 567.50", "order_1 234 567,89", "_1 234 567_", and "order_1 234 567" with no-break spaces. "order_1 234 567 and 98,765" becomes "order_1 234 567 and 100,000".
- The same table holds cases that keep today's result: "order_12 345" becomes "order_12 350", "ref 12, 1 234 567" becomes "ref 10, 1,000,000", and "Kč1 234 567" becomes "Kč1,000,000".
- The Sheets suite and the plugin suite each hold at least one of the cases that stay.
- One case table covers the numbers held with the currency switch off. Both numbers are held in "$(12)-18", "($12)-18", "€(12)-18", and "(12 USD)-18", and the one number in "Total (USD)-18.5" is held. In "$5 -18" and "$(12) -18", the first number alone is held. In "$(1,234)-5,678 and 9,876", the first two are held.
- At an offset of -1, "$(1.24)-1.86" becomes "$(1.20)-1.90". Every percent sign case passes unchanged.
- A cell of "x_1" and then 20,000 groups of " 234" is read within 100 ms.
- Section 6 of the manual test page holds a row with a space-grouped number right after an underscore, and its expected values and tester's notes cover it.
- The extension's README, `js/README.md`, and the comments on both rules state the new behavior. The changelog's Unreleased section holds an entry with a before and an after for each issue whose Sheets result changes.
