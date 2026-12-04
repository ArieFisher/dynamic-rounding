---
id: note-b
branch_prefix: docs
plan_version: 1
---

## Goal

`docs/dry-run/note-b.md` exists and holds exactly one line: `Dry run task b.`

## Acceptance tests

- `cat docs/dry-run/note-b.md` prints `Dry run task b.` and nothing else.
- `scripts/check-files.sh --range origin/main HEAD` exits 0.
