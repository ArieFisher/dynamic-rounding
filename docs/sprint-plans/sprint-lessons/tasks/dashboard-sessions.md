---
id: dashboard-sessions
branch_prefix: chore
depends_on: [dashboard-look]
plan_version: 1
---

## Goal

A node on the sprint dashboard lists the task's sessions since the last halt closed, each with its outcome, in place of the mode list and the attempts line. `sprint.md` holds the design under "The dashboard".

- The line reads `sessions: run ❌; replan ✅; run ✅`: each session's mode in start order, then ✅ when the session published a commit or a no-change result, ❌ when it published neither, and `…` while it runs.
- A replan shows on the node of each task whose session or attempt cap opened a plan-change issue the replan answered.
- Sessions started before the last halt closed leave the node. The sprint's session counts at the foot of the dashboard keep counting them as today.
- The node holds no attempts line. The attempt cap and the plan-change issue it opens stay as they are.

## Acceptance tests

- `node scripts/sprint-controller-test.js` passes, with a case table of session lists and the line each gives: a run that published a pull request, a run that wrote a plan-change file, a replan that published, a replan that published nothing, a running session, and a session before a closed halt.
- A case holds the history of `test-page-expectations` in the cell-reading-defects sprint after its halt closed, a run that opened a plan-change issue, a replan, and a run that published, and gives `sessions: run ❌; replan ✅; run ✅`.
- The dashboard text holds no `attempts:` line.
