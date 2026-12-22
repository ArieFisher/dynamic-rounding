---
id: delimited-plugin
branch_prefix: refactor
depends_on: [delimited-extension]
agent: claude
plan_version: 1
---

## Goal

The code that commit `e352acdd1c1b003c9e9b9dcc2ede4dc2e0128f6b` added holds no cleanup that `/simplify` finds and that needs no decision. That commit is pull request 1196: the plugin simplifies a labeled block that holds CSV or TSV.

Run `/simplify` on that commit's change as `docs/sprint-plans/1207-simplify-new-table-shapes/sprint.md` describes under "How each task runs `/simplify`" and "What a task may change". Nothing a user can see changes: every reply block gives the same text.

The product code sits in `claude-code-plugin/hooks/markdown-adapter.js` and `claude-code-plugin/hooks/text-table.js`. Issues 1193, 1194, and 1195 already hold three known limits of this code. Leave those limits as they are, and open no second issue for them.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- The text table step gives the same output before and after the change on at least 100,000 random texts. The texts hold markdown tables, `csv` and `tsv` blocks with even and uneven rows, quoted fields, indented fences, and fences that never close. The pull request states the count and the result; the comparison script stays out of the commit.
