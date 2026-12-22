---
id: delimited-extension
branch_prefix: refactor
depends_on: [label-value-column]
agent: claude
plan_version: 1
---

## Goal

The code that commit `572a9c3b5be0ae95d927dcf1cab8184257f475cb` added holds no cleanup that `/simplify` finds and that needs no decision. That commit is pull request 1192: a right-click on a `<pre>` element that holds CSV or TSV registers it as a delimited block.

Run `/simplify` on that commit's change as `docs/sprint-plans/1207-simplify-new-table-shapes/sprint.md` describes under "How each task runs `/simplify`" and "What a task may change". Nothing a user can see changes: the same blocks register, each field shows the same text, and a toggle off returns the page's text exactly.

Most of the product code sits in `chrome-extension/content.js` and in `adapters.js`, `cells.js`, `classify.js`, and `detect.js` under `chrome-extension/lib/dr-table/`. Pull request 1205 has since changed three of those files.

## Acceptance tests

- The tests under "Acceptance tests for every task" in `sprint.md` pass.
- `node scripts/check-test-page.js 19 20 51` passes on every table.
- The restore of a delimited block still pairs text by text node, and the pulse keeps its cap on the boxes it reads.
- On a block of 10,000 rows of 5 fields in headless Chromium, the median times of three runs to register and to simplify are at most 1.5 times the medians on `main`, measured on the same runner; single runs of pull request 1192 varied by a factor of two. The pull request states both.
- `docs/table-kind-pairs.md` still lists every way a delimited block differs from a native table and a grid.
