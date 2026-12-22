---
id: test-page-expectations
branch_prefix: docs
plan_version: 2
---

## Goal

Sections 2 and 25 of the manual test page each hold an expected-value comment the test page check reads, and the check passes on each section on `main`, each run alone, before any fix of this sprint.

`sprint.md` holds the design: one `<input> -> <output>` line per cell that holds a number, a date, or a time, where the input is the cell's shown text with each whitespace run turned into one space, and the output is the text the cell shows after a press on its table pillbox under the shipped defaults, read from a run on `main`. Section 25's comment of notes for a person gives way to the lines the check reads; its tester's notes stay as they are. The change is the manual test page alone.

## Acceptance tests

- `node scripts/check-test-page.js 2` passes on section 2's native table, and, in its own run, `node scripts/check-test-page.js 25` passes on section 25's native table and grid.
- Every cell in sections 2 and 25 that holds a number, a date, or a time has one line in its section's comment, and no line names text that no cell holds.
- The tester's notes of sections 2 and 25 are unchanged, and the page holds no other change.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
