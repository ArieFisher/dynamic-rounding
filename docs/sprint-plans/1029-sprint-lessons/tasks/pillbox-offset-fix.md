---
id: pillbox-offset-fix
branch_prefix: fix
depends_on: [pillbox-offset-spike]
plan_version: 1
---

## Goal

The fix that `docs/research/pillbox-offset-after-press.md` names is in place, and one run of the test page check presses section 2 and then section 25 and passes on every table of both sections.

## Acceptance tests

- `node scripts/check-test-page.js 2 25` passes three runs of three.
- `node scripts/check-test-page.js 25 2` passes three runs of three.
- The check's placement tolerance stays at 20 pixels, unless the research note's verdict names the tolerance as the fault and states the new value with its reason.
- `node chrome-extension/tests.js` passes.
