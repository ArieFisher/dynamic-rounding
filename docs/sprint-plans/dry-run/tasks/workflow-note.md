---
id: workflow-note
branch_prefix: chore
plan_version: 1
---

## Goal

`.github/dry-run-note.md` exists and holds exactly one line: `Dry run workflow note.`

## Acceptance tests

- `cat .github/dry-run-note.md` prints `Dry run workflow note.` and nothing else.
- `scripts/check-files.sh --range origin/main HEAD` exits 0.
