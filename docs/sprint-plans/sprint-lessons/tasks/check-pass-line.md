---
id: check-pass-line
branch_prefix: chore
plan_version: 1
---

## Goal

The file check and the vocabulary check each print one line when they pass, so whoever runs them can tell a pass from a check that never ran. `sprint.md` holds the design under "Check output".

- On a pass, the file check prints `check-files: <count> file(s) passed.` and the vocabulary check prints `check-vocab: passed.`
- With nothing to check, the file check prints `check-files: no files to check.` and the vocabulary check `check-vocab: no lines to check.`
- Each line goes to standard output. A failure prints as today.

## Acceptance tests

- `bash scripts/check-files-test.sh` passes, with cases for each of the two new lines.
- `bash scripts/check-vocab-test.sh` passes, with cases for each of the two new lines.
- Every caller of either check that reads its output, in the workflows and the hooks, still reads it as before.
