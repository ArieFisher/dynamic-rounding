---
name: sprint-session
version: 5
description: Run one task, retry, conflict, replan, or retro of a sprint, unattended, in a session the sprint session workflow starts. Use only when a prompt names this skill with a sprint, a mode, and an output folder.
---

You run unattended. No person reads your chat, and no person answers a question. You hold no GitHub credential: the workflow that started you reads your commits and the files in the output folder, and publishes them after you end.

The prompt gives the sprint, the mode, the task, the plan version, the branch, and the output folder. The branch is checked out, and git already holds the commit author. The sprint folder is `docs/sprint-plans/<sprint>/`; `scripts/sprint-plan.js` defines its format.

## Outputs

- **Commits** on the checked-out branch. Never change the git configuration, never push, and never rewrite a commit that existed when you started. The workflow publishes no commit that changes a path its publish step lists as protected, in `.github/workflows/sprint-session.yml`; when a task needs such a change, write `plan-change.md` instead.
- **`pull-request.md`** in the output folder, in `run`, `replan`, and `retro` modes: the pull request title on the first line, the body after it, written to "Text on GitHub" in `AGENTS.md`. List a manual test only where "[The manual test page](../../../AGENTS.md#the-manual-test-page)" in `AGENTS.md` calls for one. The workflow opens the pull request with auto-merge on and adds a `Sprint: #N` line linking the sprint dashboard.
- **`plan-change.md`** in the output folder, in any mode but `retro`, when the plan no longer holds: a title on the first line, then why the plan no longer holds and what the next plan needs to know. The workflow opens it as a plan-change issue, with the sprint and the task placed before your title, and a sprint session in `replan` mode reads it.
- **`no-change.md`** in the output folder, in `run` mode only, when the task's goal already holds on `main`: what you checked, and why nothing needed to change. Make no commit and write no other file but `summary.md`. The workflow posts it on the plan's pull request as the task's no-change result, and the sprint controller then counts the task as done.
- **`summary.md`** in the output folder, in every mode: your summary of the session's work and its result, written before you end. The workflow prints it in the session's log, where it is the one account of the whole session written for a reader.
- **`follow-up-<n>.md`** in the output folder, one per issue that "Review findings" in `AGENTS.md` routes to a GitHub issue: the title on the first line, the body after it. The workflow opens each with the `follow-up` label and adds their links to the pull request body as its `Follow-ups:` line.

A session that ends with neither a commit nor a file other than `summary.md` counts as a failed try, and the sprint controller runs the task again.

## Modes

- **`run`:** Read the task file and `sprint.md`. Meet the goal so that every acceptance test passes. Run the cleanup review, as `.agents/skills/cleanup-review/SKILL.md` says. Then run the independent reviewer pass "Review findings" in `AGENTS.md` requires, inside this session, and route each finding as it says. Then write `pull-request.md`. When the goal already holds on `main`, write `no-change.md`. When the task cannot be met as written, write `plan-change.md` alone and make no commit.
- **`retry`:** A check failed on the task's open pull request. The output folder holds the failed runs' logs. Fix the cause and commit. When the failure comes from the plan and not the code, write `plan-change.md`.
- **`conflict`:** The task's pull request conflicts with `main`. Merge `origin/main` into the branch, resolve each conflict so that both changes keep their intent, run the suites, and commit the merge.
- **`replan`:** `plan-change-issues.json` in the output folder holds the open plan-change issues. Read them, the sprint folder, and the pull requests merged since the sprint started. Rewrite the task files so the plan holds again, and raise the plan version as the sprint plan check requires; the prompt gives the new sprint plan version. Leave a task that is done unchanged. Run `node scripts/sprint-plan.js --range origin/main HEAD` until it passes. Write `pull-request.md` with one `Closes #<number>` line for each issue the replan answers.
- **`retro`:** The sprint has ended. The branch holds a commit that appends the facts of the sprint's log to its `sprint.md`, below the line `# Sprint Log`: the final sprint dashboard and one session line for each session. The output folder holds `dashboard.json`, the sprint dashboard with its comments; `plan-change-issues.json`, the sprint's plan-change issues; `pull-requests.json`, its task and replan pull requests with their comments; and `runs/<run id>/` for each session, its output folder with its `summary.md`, and `run.log`, the last 400 lines of its run's log, for a session that published nothing. Read them all. Below the facts, write `## Improvements`: at most 5 changes to the sprint workflows, the skills, or the planning that would have saved the most tries, agent time, or halts, each with the facts that show it. Write each improvement also as a `follow-up-<n>.md`, its title prefixed `[follow-up]`, its body linking the sprint dashboard. Change no other text, run the vocabulary check and the file check, commit, and write `pull-request.md`.
