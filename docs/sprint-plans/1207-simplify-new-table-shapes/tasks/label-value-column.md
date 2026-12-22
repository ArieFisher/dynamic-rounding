---
id: label-value-column
branch_prefix: refactor
agent: claude
plan_version: 1
---

## Goal

The code that commit `f9aca3f4c02e9221ce29be9b0959c3af5cac7239` added holds no cleanup that `/simplify` finds and that needs no decision. That commit is pull request 1191: a right-click registers a label-and-value column, and the test page check reads a section whose table registers on a right-click.

Run `/simplify` on that commit's change as `docs/sprint-plans/1207-simplify-new-table-shapes/sprint.md` describes under "How each task runs `/simplify`" and "What a task may change". Nothing a user can see changes: the same tables register, at load and on a right-click.

The product code sits in `chrome-extension/lib/dr-table/detect.js` and `scripts/check-test-page.js`. Pull request 1205 has since changed `detect.js`.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- `node scripts/check-test-page.js 12 50 51` passes on every table: a grid that registers on a right-click, the stacked tables, and the label-and-value columns.
- The geometry probe still reads at most the sample of rows the detection settings hold, and reads row edges only when first-cell widths differ.
