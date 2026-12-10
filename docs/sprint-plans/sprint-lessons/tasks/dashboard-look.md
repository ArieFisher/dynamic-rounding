---
id: dashboard-look
branch_prefix: chore
area: sprint
plan_version: 1
---

## Goal

Every task name and line on the sprint dashboard reads clearly, and each node shows how long its task has taken in place of two clock times. `sprint.md` holds the design under "The dashboard".

- A done task has a pale green fill and an in-progress task a pale amber fill, each with dark text. A ready task has a white fill and a thick blue border. A waiting task keeps Mermaid's own fill.
- A ready task that waits only because a task of its area holds that area shows as waiting, with no fill, and one line naming the task it waits for: `waits for <task id>`.
- A node's `start:` and `end:` lines give way to one line: the whole minutes from the task's first session to its end, as `3 min.` for a done task and `2 min ...` for an in-progress task. From 60 minutes on, the line reads `1 h 5 min.` or `1 h 5 min ...`. A task with no session shows no time line.
- The legend reads, in this order: `Green: done.`, `Amber: a sprint session is running, or a pull request is open.`, `Blue border: every dependency done; the task has not started.`, `No fill: waiting for another task.` The paragraph under the legend states what a node's time line holds, with no clock times.
- The comment above the link style in the dashboard code states what GitHub draws, not that a link takes its node's text color.

## Acceptance tests

- `node scripts/sprint-controller-test.js` passes, with a case table that gives the node text and fill for a done, an in-progress, a ready, a waiting, and an area-held task, and the time line at 0, 3, 59, 60, and 65 minutes.
- No fill in the dashboard code gives a text contrast below 4.5 to 1 against GitHub's link blue, `#0969da`; the test computes the contrast of each fill.
- The dashboard text holds no `start:` or `end:` line and no `Amber: a sprint session runs`.
