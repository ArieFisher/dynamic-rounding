---
id: range-percent-sign
branch_prefix: fix
depends_on: [number-before-underscore]
plan_version: 1
---

## Goal

With the percent switch off, both ends of a range stay as written when a percent sign follows the first end, as the extension's README already states. A percent sign that belongs to an earlier amount, with no range between, still holds nothing. `sprint.md` holds the reasoning under "Percent signs in a range". The pull request closes [#1289](https://github.com/ArieFisher/dynamic-rounding/issues/1289).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table holds the percent switch off and gives, for each number, whether it is held. Both numbers are held in "12%–18", "12% to 18", "12%-18", "(12)% to (18)", "12–18%", and "12%–18%". Only the first is held in "5% 18", "5% -18", "rose 5%, 18 units", "5% to do 18", and "12%/18". In "12%–18 – 24", the first two are held and 24 is not.
- With the percent switch on, "12%–18" becomes "10%–20" at the default offset, as on `main`.
- Every existing case for the currency switch passes unchanged.
- The text the test reads before a number has the same limit as the currency test.
- The Range row in section 2 of the manual test page holds "12%–18", and its expected values and tester's notes cover it.
- The comment above the currency and percent patterns and the percent switch text in the extension's README match the behavior.
