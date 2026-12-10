---
id: python-large-tie
branch_prefix: fix
area: python
plan_version: 1
---

## Goal

Python rounds an exact tie up at any size, as JavaScript does, so every platform returns the same result for every input in the shared case table: `round_dynamic(1234567890.5, offset=-9)` returns 1234567891 and `round_dynamic(16777216.5, offset=-7)` returns 16777217. Fixes [#863](https://github.com/ArieFisher/dynamic-rounding/issues/863).

`sprint.md` holds the decision and the design: Python's rounding of `absolute value / step` rounds a tie up with no size limit, and the small addition before rounding comes out if the suites pass without it. The change is the Python package, its tests, one row group in `js/round-dynamic-cases.json`, and `python/README.md` where it states a tie rule.

## Acceptance tests

- `js/round-dynamic-cases.json` holds a row group of large exact ties, 1234567890.5 at offset -9 and 16777216.5 at offset -7 among them, each expecting the tie-up result.
- `node js/tests.js` and `node chrome-extension/tests.js` pass with the new rows, unchanged in their code.
- From `python/`, `pip install -e ".[dev]"` then `pytest` passes, the case table rows included, and fails on `main` for the new rows.
- When the addition before rounding comes out, no Python name is left with no reader; when it stays, a comment beside it holds the case that needs it.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
