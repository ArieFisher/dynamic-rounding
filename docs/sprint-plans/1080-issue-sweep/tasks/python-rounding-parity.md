---
id: python-rounding-parity
branch_prefix: fix
plan_version: 1
---

## Goal

Python's `round_dynamic` gives the result the Sheets library and the extension give for every input the shared case table covers, in two regions it misses today ([#223](https://github.com/ArieFisher/dynamic-rounding/issues/223), path 1 for both rules). The JavaScript rounding is the truth, and stays as it is.

- **Whole-number snap.** A result of 10 or above snaps to the nearest whole number, half up, as the JavaScript rounding does.
- **Ties.** An exact tie rounds up at any size, not only while the value divided by the step stays below 2 to the 24th power.

Python's built-in rounding rounds a tie to the even neighbor, so neither rule may rest on it. The shared case table gains rows in both regions, so every suite that reads it holds the rules.

The pull request closes #223.

## Acceptance tests

- The shared case table holds a row for each input, with the result the JavaScript suites give: 603.84 at offset -1.75 gives 608; 12.34 at -2 gives 12; 12.3 at -1.5 gives 13; 1234567890.5 at -9 gives 1234567891; 16777216.5 at -7 gives 16777217; and at least one row each of a fractional step below 10, a negative value, and a tie just below 2 to the 24th power.
- `node js/tests.js` and `node chrome-extension/tests.js` pass with the new rows.
- `pytest` from `python/`, with the development extras installed (pandas included, so the shared case table test runs and does not skip), passes with the new rows. CI does not run the Python suite, so the pull request's `## Tested` holds the session's run.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
