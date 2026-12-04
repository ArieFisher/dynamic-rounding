---
plan_version: 1
---

# Sprint: dry run

## Intent

Prove the unattended sprint system end to end before a real sprint uses it. Each task writes one line to a scratch file under `docs/dry-run/`, a folder no package, build, or suite reads, so a mistake costs nothing.

The sprint exercises:

- **Dispatch:** the sprint controller starts a sprint session for each ready task.
- **Merge:** each task pull request merges once its checks pass.
- **Update:** `note-a` and `note-b` run at the same time, so the second of the two pull requests to pass its checks falls behind `main`, and the sprint controller updates its branch.
- **Plan change and replan:** `workflow-note` asks for a file under `.github/`, which a sprint session cannot publish, so a plan-change issue opens and a replan session rewrites the task.
- **End:** when the last task merges, the sprint controller opens the sprint-complete issue and starts the end bump. No task touches a package, so the bump workflow runs and opens no pull request.

A person deletes this folder and `docs/dry-run/` in one pull request after the sprint ends.

## Design

Two tasks with no dependency and no area run at once, which is what makes one pull request fall behind. A third task forces the plan change through the publish step's protected-path check, the one path to a plan-change issue that does not depend on a session's judgement. Rejected: one task alone, which proves neither the update nor the replan; and a task touching a package, which would raise a real version for no change.

## Simplicity

1. **Size:** three task files and three one-line scratch files; no code. The folder and the scratch files leave in one pull request after the sprint.
2. **Duplicates:** none; the sprint uses the controller and workflows as they are.
3. **Removals:** each task proves one step the intent lists; removing one leaves that step unproved.
4. **Orphans:** the scratch files are orphans by design, removed with the folder.
5. **Bounds:** the controller's caps hold as they are: at most 9 sessions for 3 tasks, 3 attempts per task, 3 replans.
6. **Current behavior:** `main` requires the `file-gate` and `test` checks and an up-to-date branch, read from the plan of pull request 2 on 2026-12-03.
