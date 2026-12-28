---
id: plugin-list-fences
branch_prefix: fix
depends_on: [csv-quote-space, plugin-cell-markup]
plan_version: 1
---

## Goal

The plugin finds the opening fence of a code block on the same line as one or more list markers. The tables after the block then simplify, and so does a `csv` or `tsv` block opened this way. `sprint.md` holds the parts of the specification in scope under "Links, code spans, and lists in the plugin", and the reason block quotes stay out under "Decisions". The pull request closes [#1195](https://github.com/ArieFisher/dynamic-rounding/issues/1195).

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- One case table in the plugin suite puts a block before a markdown table and expects that table to simplify: a `js` block after "1. ", a `csv` block after "- ", a `csv` block opened with tildes after "10) ", and a `csv` block after "- 1. ". Each `csv` block simplifies too, with its indentation unchanged.
- In each of these, the later table gives the same result as on `main`: a line "- " and a fence inside an open code block, which closes nothing; a marker and five or more spaces before a fence; a number of 10 digits before a fence; and a `csv` block in a block quote, which itself stays as written.
- A `csv` block opened on a list marker line with no closing fence stays as written, and so does the rest of the reply block.
- A line of 50,000 list markers is read within 1 second.
- The plugin README's known limits state the block quote case alone. The "labeled block" row of `docs/vocabulary.md` and `docs/design.md` hold no statement the change makes false.
- `claude plugin validate --strict claude-code-plugin` passes, or the pull request states that the session could not run it.
