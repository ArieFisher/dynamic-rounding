---
id: note-a
branch_prefix: docs
plan_version: 1
---

## Goal

`docs/dry-run/note-a.md` exists and holds exactly one line: `Dry run task a.`

## Acceptance tests

- `cat docs/dry-run/note-a.md` prints `Dry run task a.` and nothing else.
- `scripts/check-files.sh --range origin/main HEAD` exits 0.
