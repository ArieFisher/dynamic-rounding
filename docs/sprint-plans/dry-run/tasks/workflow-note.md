---
id: workflow-note
branch_prefix: docs
plan_version: 2
---

## Goal

`docs/dry-run/workflow-note.md` exists and holds exactly one line: `Dry run workflow note.`

## Acceptance tests

- `cat docs/dry-run/workflow-note.md` prints `Dry run workflow note.` and nothing else.
- `scripts/check-files.sh --range origin/main HEAD` exits 0.
