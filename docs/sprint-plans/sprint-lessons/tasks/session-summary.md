---
id: session-summary
branch_prefix: fix
depends_on: [replan-race]
plan_version: 1
---

## Goal

The log of every sprint session run holds the session's own summary of its work, also when a later turn, such as a timer the session set firing after the work is done, ends the session. `sprint.md` holds the design under "Session summary".

- In every mode, the sprint-session skill asks for `summary.md` in the output folder: the session's summary, written before it ends.
- After the session step, the session workflow prints `summary.md`, or one line stating that the session wrote none.

## Acceptance tests

- The sprint-session skill lists `summary.md` among the output files, for every mode.
- The session workflow prints `summary.md` after the session step, in a step that runs whether the session step passed or failed, and prints `The session wrote no summary.md.` when the file is missing.
- `node scripts/sprint-controller-test.js` passes.
