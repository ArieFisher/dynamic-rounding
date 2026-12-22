---
id: sort-mark
branch_prefix: fix
plan_version: 1
---

## Goal

A table that is on stays on when the user sorts it and the header shows the sort direction as text, such as "Age" becoming "Age 🔽" or "Age ↕" becoming "Age ▲". The table keeps all its table settings, its range expression included, because no fresh registration runs.

Two header texts match when their letters and digits match, in any script. A header whose letters or digits change is still a new header. `sprint.md` holds the reasoning under "Header texts: letters and digits".

`docs/vocabulary.md` defines "sort mark", and its "shape fingerprint" row states how header texts compare.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table covers the comparison: a sort mark added, changed, and removed; a symbol with no space before it ("Age🔽"); a non-Latin header with a sort mark; "Q1" against "Q2"; and "Age" against "Visits". The last two do not match.
- The cases run on a native table and on a grid that has a header row, with the same results.
- On a table that is on with the range expression "B2:D4", a sort that adds a sort mark leaves the table on with the same range expression and lens, and the sorted rows show simplified values.
- In headless Chromium, the new test page section holds a table whose header button sorts the rows and adds a sort mark. After a press on the table pillbox and then a sort, the table pillbox still shows on and every row in the new order shows simplified values.
