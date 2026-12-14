---
id: long-cell-linear
branch_prefix: fix
plan_version: 1
---

## Goal

Reading one cell takes time that grows no faster than about the cell's length times its logarithm, with no change to any result ([#797](https://github.com/ArieFisher/dynamic-rounding/issues/797)). On `main` three steps of the classification ladder grow with the square of a cell's length; `sprint.md` lists them, with timings, under "Long cells", and holds the design.

- The check that holds a number inside a masked range, and the check that holds a date or a time inside an address or beside a held value, each read the cell's ranges once, sorted, not once per value.
- The number reader's strip of format marks reads each run of whitespace once, not once per whitespace character.

The identifier scan, the sign check, and the bracket check already read the cell in linear time on `main`, and stay as they are. The Sheets build rewrites the Sheets library and the plugin library in the same change.

The pull request closes #797.

## Acceptance tests

- A test piece in the extension suite times `classifyCell` on each cell below at two lengths, the second twice the first, and asserts the longer one takes under 3 times as long, the ratio a length-times-logarithm cost stays under with room for timing noise: " 12 a.co" repeated 7,000 and 14,000 times; " a.co/2021-06-03" repeated 3,000 and 6,000 times; "2021-06-03 " repeated 4,000 and 8,000 times; "5", then k spaces, "to", k spaces, and "18 pts", at k of 12,500 and 25,000. Each timing takes the best of three runs.
- One case table, run before and after the change on the same inputs, holds the classification of each long cell above at its shorter length and of at least 20 short cells that hold masked ranges, addresses, held values, and whitespace between digits ("1 234 567", "1 E5", "$ 1,234"); every classification is unchanged.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
