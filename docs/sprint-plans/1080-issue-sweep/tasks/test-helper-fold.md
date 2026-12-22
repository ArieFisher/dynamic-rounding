---
id: test-helper-fold
branch_prefix: refactor
plan_version: 1
---

## Goal

The extension's test code builds a fake element, sets the sidebar's bus answer for the active table, and reads an element's appended children one way each ([#880](https://github.com/ArieFisher/dynamic-rounding/issues/880), path 1). No product code changes. `sprint.md` holds the design under "Test helpers first".

- Every fake element comes from the shared builder in the extension's test helpers: the stand-alone button stub, the inline element stubs in the detection tests, and the local element builders in the sidebar tests and the source checks.
- The shared builder answers to one name for its children and one for its tag; the old names and their readers are gone.
- The active table answer is one write to the harness's answer map, and every test sets it that way.
- The two tests that use the child recorder read the element's children directly, and the child recorder is gone.

The pull request closes #880.

## Acceptance tests

- `node chrome-extension/tests.js` passes with the same count of assertions as `main` or more, and no assertion is removed without a replacement that checks the same behavior.
- `grep -rn "_children\|_tag\b\|makeMockButton\|recordAppendedChildren" chrome-extension/tests/` finds nothing.
- `git diff --stat origin/main -- chrome-extension/ ':!chrome-extension/tests/'` shows no change: the task changes test code alone.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
