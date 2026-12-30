---
id: backtick-in-link-target
branch_prefix: fix
plan_version: 1
---

## Goal

The plugin never pairs a backtick inside a link's target with a backtick after the link. A number in a code span after such a link stays as written, and no cell makes the adapter fail. `sprint.md` holds the reasoning and the parts of the specification in scope under "Backticks". The pull request closes [#1375](https://github.com/ArieFisher/dynamic-rounding/issues/1375).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table in the plugin suite gives the drawing hook's text for a cell at the shipped defaults:

  | Cell | Result |
  | --- | --- |
  | ``` [a](b`c) 7 `12,345` ``` | unchanged |
  | ``` ![a](b`c) `12,345` 98,765 ``` | 98,765 alone becomes 100,000 |
  | ``` [a](b`c) [d](e`f) `12,345` 98,765 ``` | 98,765 alone becomes 100,000 |
  | ``` [a](b``c) `12,345` ``9,876`` ``` | unchanged |
  | ``` [`1,234`](u`v) `5,678` ``` | unchanged |
  | ``` [a](`x) \`` ` 12,345 ``` | 12,345 becomes 10,000 |

- The same table holds two cases that keep today's result. In ``` `x [a](b`c) 12,345` ```, the code span opens before the link, so 12,345 becomes 10,000. In ``` [a][r`x] `12,345` ```, with no definition for the label, 12,345 becomes 10,000.
- In each case, a number in another row of the table rounds.
- Every existing case for links, reference links, and code spans passes unchanged.
- A cell that repeats ``` [a](b`c) `1` ``` 5,000 times, and a cell that holds 600 runs of 1 to 300 backticks, are each read within 1 second.
- The comments on the function state the one reading of a cell.
