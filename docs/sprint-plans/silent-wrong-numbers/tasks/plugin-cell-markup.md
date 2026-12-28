---
id: plugin-cell-markup
branch_prefix: fix
plan_version: 1
---

## Goal

The plugin reads two forms in a markdown table's cell as markdown draws them. `sprint.md` holds the parts of the specification in scope under "Links, code spans, and lists in the plugin".

- A link whose address holds balanced or backslash-escaped parentheses is a markup range, so its digits stay.
- After a backslash and a backtick, the next backtick starts a new run. No cell makes the adapter fail.

The pull request closes [#1244](https://github.com/ArieFisher/dynamic-rounding/issues/1244) and [#1211](https://github.com/ArieFisher/dynamic-rounding/issues/1211).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table in the plugin suite gives the drawing hook's text for a cell at the shipped defaults. These cells stay as written: `[12,345](https://x.test/a_(b))`, `[12,345](a(b(c(d))))`, and `[12,345](a\(b)`. `[12,345](a(b)c) 67,890` becomes `[12,345](a(b)c) 70,000`. `[12,345](a(b)`, whose parentheses do not balance, becomes `[10,000](a(b)`.
- A second case table covers a backslash before one, two, and three backticks. In each, the other cells of the table round. In ``` \``12,345` 67,890 ```, the code span keeps 12,345, and 67,890 becomes 70,000.
- Every existing case for links, reference links, and code spans passes unchanged.
- A cell that repeats `[](` 40,000 times is read within 1 second. A comment beside the nesting limit states its value and its reason.
- The "markup range" row of `docs/vocabulary.md` holds the rule for parentheses, and the comments on the two functions match the behavior.
