---
id: num-top-check
branch_prefix: fix
depends_on: [number-before-underscore]
plan_version: 1
---

## Goal

`num_top` takes a whole number of 1 or more in Google Sheets and in Python. Any other value returns an error that names the parameter and shows the value. `sprint.md` holds the choices under "Decisions". The pull request closes [#1301](https://github.com/ArieFisher/dynamic-rounding/issues/1301).

In Google Sheets, a blank takes the default of 1, and a number typed as text or held in a one-cell array counts as that number, as for the offsets. In Python, a number of another type with a whole value, such as 2.0, still counts, and text does not.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One Sheets case table on `[4428910, 983321, 42109]`, with `offset_top` 0 and `offset_other` -1: 1, `""`, and `undefined` give `[4000000, 980000, 42000]`; 2, "2", and `[[2]]` give `[4000000, 1000000, 42000]`; "abc", 0, "0", -1, 1.5, "1,0", `true`, `null`, and `NaN` each return an error whose text holds `num_top` and the value.
- One Python case table on the same data: 1, 2, and 2.0 give the same results as in Sheets; 0, -1, 1.5, "2", "abc", and `None` each raise `ValueError` whose text holds `num_top`. `round_dynamic` in dataset mode and `round_dynamic_series` with `offset_top` set both raise it.
- The offsets keep every result and error text they have on `main`.
- `pytest python` passes. Install its tools first with `pip install -e "./python[dev]"`.
- `js/README.md`, `python/README.md`, the docstrings, and the "num_top" row of `docs/vocabulary.md` state the accepted values. The changelog's Unreleased section holds an entry with a before and an after.
