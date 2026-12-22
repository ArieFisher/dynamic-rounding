# Plan: autonomous sprints

**Status:** APPROVED. The sprint-lessons sprint later replaced task areas with chains of dependencies; `docs/sprint-plans/1029-sprint-lessons/sprint.md` holds the reason.
**Created:** 2026-12-03

## 1. Intent

Replace the attended sprint-stack orchestrator agent with a system that runs a sprint unattended across independent headless Claude Code sessions, from the merge of a plan to the merge of its last task. The person approves the plan once, by merging it. After that, the system runs until every task merges or a guardrail stops it.

Decisions already taken (2026-12-03):

- Task pull requests and replan pull requests merge themselves through auto-merge.
- Each task session keeps an in-session reviewer pass before it opens its pull request.
- Version bumps pause while a sprint is active, and one bump covers the whole sprint at its end.

## 2. Terms

New vocabulary rows, added in the same branch as the code (section 7):

| Term | Meaning |
| --- | --- |
| sprint | One merged plan and its tasks, from the plan's merge to the merge of its last task. Replaces "sprint stack". |
| task | One unit of a sprint: one branch, one pull request. Replaces "sprint" as the name of one unit. |
| task file | The file that holds one task: its goal, acceptance tests, dependencies, optional area, and plan version. |
| area | A scheduling hint on a task: a module or component. The controller script runs no two tasks of the same area at once. |
| plan version | An integer on the sprint file and on each task file. A replan raises the sprint's plan version and writes it on every task file it changes. |
| controller | The workflow and script with no model that reads the sprint's state from git and GitHub and acts on it. |
| task session | A headless Claude Code session that runs one task on its own branch. Its mode is `run`, `retry`, or `conflict`. |
| replan session | A headless Claude Code session that rewrites task files in answer to plan-change issues. |
| plan-change issue | An issue labeled `plan-change` stating why the plan no longer holds. |
| halt issue | An issue labeled `sprint-halt`. While one is open, the controller script does nothing. A guardrail opens one; the person opens one to stop the sprint and closes it to resume. |

## 3. Plan format

One folder per sprint: `docs/sprint-plans/<slug>/`.

- `sprint.md`: front matter with `plan_version`. Body: intent, design reasoning, and the Simplicity section `AGENTS.md` requires.
- `tasks/<id>.md`: front matter with `id`, `branch_prefix` (`feature`, `fix`, `refactor`, `chore`, `docs`), `depends_on` (a list of task ids), `area` (optional), and `plan_version`. Body: `## Goal` and `## Acceptance tests`.

The front matter is the machine form; the body is the human form, in the same file, under "Parse the document directly". A spike is an ordinary task whose acceptance test is a verdict: its session ends with a findings pull request or with a plan-change issue. No spike field exists.

Branch name: `<branch_prefix>/<slug>-<id>-v<plan_version>`. The plan version in the branch name is what lets a check compare a pull request to the current plan without any stored state.

## 4. State, derived

The controller script reads all state from GitHub on each run, and writes none.

| State | Derived from |
| --- | --- |
| task done | a merged pull request from a branch for that task |
| task running | a branch for that task with no pull request, and an in-progress task session run for that task |
| task dead | a branch for that task with no pull request and no in-progress run: the controller script deletes the branch and counts one attempt |
| task ready | no branch, every `depends_on` task done, no running task of the same area |
| attempt count | completed task session runs for that task and plan version, by mode |
| replan pending | an open plan-change issue |
| sprint active | a sprint folder on `main` with at least one task not done |
| sprint start | the merge commit of the pull request that added the sprint folder |
| halted | an open halt issue |

The controller script creates the task branch at dispatch, before the session starts, so a second controller run sees the task as running. This closes the double-dispatch gap.

## 5. Components

### 5.1 Task file parser and plan validator (Node, no dependencies)

One module parses a sprint folder. The controller script and the validator call the same function.

The validator runs as a step of the existing `file-gate` job on every pull request that touches `docs/sprint-plans/*/`, so it is a required check with no change to branch protection. It fails when:

- a task file lacks a required field, a goal, or at least one acceptance test;
- a `depends_on` id names no task;
- the dependency graph holds a cycle;
- a changed task file does not carry the new plan version, or the sprint's plan version did not rise by exactly 1;
- a second sprint folder is added while another sprint is active;
- parsing finds no task file ("Fail closed").

A second step of the same job, the plan version check, runs on task branches: it reads the plan version from the branch name and fails when the task file on `main` carries a different one. A task pull request from an old plan version then cannot merge, and the controller script closes it and re-dispatches the task.

### 5.2 Controller workflow

Triggers: a merge to `main`, a new or closed plan-change issue, a closed halt issue, a completed `Tests` or `Repo hygiene` run on a task branch, a completed task session run, and an hourly schedule as a backstop. One concurrency group, `cancel-in-progress: false`. A run dropped from the queue loses nothing, because the next run reads the whole state again.

Each run, in order:

0. If a halt issue is open, stop.
1. If a plan-change issue is open and no replan session or replan pull request exists: dispatch a replan session. Dispatch no new task while a replan is pending.
2. For each open task pull request:
   - behind `main` with no conflict: call the update-branch endpoint;
   - in conflict: under the conflict limits (section 6), dispatch a conflict session, close the pull request and re-run the task from `main`, or open a plan-change issue;
   - a required check failed: dispatch one retry session; on a second failure close the pull request and open a plan-change issue;
   - from an old plan version: close it, delete the branch, and treat the task as ready.
3. Dispatch every ready task, up to the per-run cap.
4. If every task is done: dispatch the end-of-sprint bump (section 5.5) and open one sprint-complete issue holding every unchecked manual test from the sprint's merged pull requests (pending decision 1).

Dispatch starts the task session workflow by `workflow_dispatch`, one run per task. The sessions run as separate workflow runs and not as jobs of the controller run: a job inside the controller run would hold the concurrency group for the whole session and block every later controller run.

### 5.3 Task session workflow

Inputs: sprint slug, task id, plan version, mode. It checks out the task branch, runs headless Claude Code with the task session skill and a turn cap, and authenticates as the GitHub App, so its pushes, pull requests, and merges start workflows. Merges made with the default workflow token start none.

### 5.4 Session skills

Short, and they state outcomes, not steps. Each session reads `AGENTS.md` and the vocabulary as every session does, so the skills restate no repository rule.

- **Task session (`run`, `retry`):** Read the task file and the sprint file. Meet the acceptance tests. Before opening the pull request, run an independent reviewer pass inside the session and route findings per "Review findings". Open the pull request with auto-merge on. If the task cannot be met as written, open a plan-change issue holding the reason and stop. In `retry` mode, start from the failing checks on the existing pull request.
- **Conflict session:** Rebase the task branch onto `main`, resolve the conflict to keep both changes' intent, run the suites, and push.
- **Replan session:** Read every open plan-change issue and the merged work. Rewrite the task files, raise the plan version, open a `plan/` pull request with auto-merge on, and close the plan-change issues it answers.

### 5.5 Version bumps during a sprint

The bump workflow gains one condition and one trigger:

- On a merged pull request, it skips when a sprint is active, read by the shared parser.
- On `workflow_dispatch` from the controller script at sprint end, it reads the changed files as the diff from the sprint start to `main`, and raises the minor version when any pull request merged in that window carries the `minor` label.

Everything after the changed-file list stays one path: the same bump script and the same bump pull request.

### 5.6 Guardrails

| Cap | Value | Reason (estimate) | At the cap |
| --- | --- | --- | --- |
| task sessions dispatched per controller run | 4 | bounds spend from one burst of merges | dispatch stops for that run; the next run continues |
| turns per session | 80 | the existing tasks completed in fewer, by guess | the session ends; the controller script counts a dead attempt |
| task sessions per sprint | 3 times the task count | one run plus a retry plus a conflict per task | halt issue |
| attempts per task (`run`, `retry`, re-run) | 3 | the retry rule plus one re-run after a second conflict | plan-change issue |
| conflict sessions per task | 1, a second conflict closes and re-runs, a third opens a plan-change issue | the conflict rule | plan-change issue |
| replans per sprint | 3 | a plan that fails three times needs a person | halt issue |
| session wall time | 60 minutes | the Actions job limit is longer; this bounds a stuck session | the run fails; counted as a dead attempt |

Every cap that halts opens one halt issue holding which cap and the counts.

## 6. Rule changes

Changes to `AGENTS.md`, each in the branch whose code needs it:

- **Merge train:** "Never enable auto-merge" gains one exception: the controller and its sessions enable auto-merge on task and replan pull requests. Every other pull request is unchanged.
- **Ask first, merging:** applies to attended sessions.
- **Documents track behavior:** a sprint folder's task files are rewritten by replans until the sprint ends; after that they are a historical record.
- **Review findings:** the FYI bucket's "one line in the sprint log" goes, because no run log exists. The pointer to the sprint-stack skill points to the task session skill.
- **How versions move:** bumps skip during an active sprint; one bump at the sprint's end.
- **Attribution:** pending decision 2.

Vocabulary: the rows in section 2, and the `orchestrator agent` row's example drops "a sprint stack".

## 7. Delivery

Three pull requests, in order. This plan cannot run on the system it builds.

1. **`feature/sprint-task-format`:** the parser, the validator step, its self-test, the new planning skill, which replaces the sprint-plan skill in place, and the vocabulary rows for the plan format. Usable alone: new plans use the new format. The sprint-stack skill reads only the old format, so between pull requests 1 and 2 no skill runs a new plan.
2. **`feature/sprint-controller`:** the controller workflow and script, the task session workflow, the three session skills, the plan version check, the bump workflow change, the rule changes, and the removal of the sprint-stack skill and its orphans.
3. **`chore/sprint-dry-run`:** a two-task sprint whose tasks touch only a scratch-safe document, to prove dispatch, auto-merge, update-branch, the end bump, and one forced plan-change issue end to end. Deleted after it passes.

Setup only the person can do, before pull request 2 runs (each one "Ask first"):

- create a GitHub App with contents, pull requests, issues, and actions write on this repository, and store its ID and private key as repository secrets;
- store an Anthropic API key as a repository secret;
- create the `plan-change` and `sprint-halt` labels.

Third-party facts to read from documentation before building pull request 2:

- the Claude Code GitHub Action: its inputs for the prompt, the turn cap, and allowed tools;
- whether a merge done by auto-merge that an App enabled starts `pull_request: closed` workflows;
- whether the update-branch endpoint works while the repository's "allow update branch" setting is off (read 2026-12-03: off);
- how an Actions concurrency group treats a queued run when a newer one arrives.

## 8. Simplicity

1. **Size.** Removed: the two skills, 475 lines of instruction (counted), plus the JSON handoff step, the run log, the spike hand-off, worktrees, and the liveness checks. Added, by estimate: planning skill about 80 lines and three session skills about 90 lines together (instruction); parser and validator about 150 code lines and 20 comment lines, with about 150 test lines; controller script about 350 code lines and 40 comment lines, with about 400 test lines; two workflows about 110 lines; bump workflow about 15 lines. Instruction shrinks by about 300 lines; code grows by about 800 lines plus tests. Each code addition maps to a requirement: the parser and validator to "the validator passes", the controller to "deterministic, no model", the workflows to "one session per task", the bump change to "pause bumps".
2. **Duplicates.** (a) The controller script and the validator both parse task files: one shared parser from the start. (b) The bump workflow's 40-attempt merge-state polling loop and the task pull requests' auto-merge are two ways of merging once checks pass. The bump pull request can enable auto-merge too, which deletes the loop and leaves a behind bump pull request to the controller's update step. Pending decision 3; if yes, it ships as its own `refactor/` pull request first.
3. **Removals.** The sprint-level repository conventions section goes (it copies `AGENTS.md`). The Mermaid graph goes: the front matter holds the graph and the validator checks it. The spike field never exists. A separate kill-switch setting never exists: the halt issue serves as both the guardrail notice and the kill switch.
4. **Orphans.** The `.sprint-stack/` line in `.gitignore`, the sprint-stack pointer and the sprint log line in `AGENTS.md`, and the `orchestrator agent` example: all removed in pull request 2. The existing sprint plans, JSON handoffs, and run logs are historical records and stay.
5. **Bounds.** Every cap is in section 5.6 with its value, reason, and behavior at the cap. The controller script reads at most 100 open pull requests and 100 runs per page, one page each, and opens a halt issue when either page is full.
6. **Current behavior.** Read from the repository on 2026-12-03: branch protection on `main` requires `file-gate` and `test`, requires the branch to be up to date, and requires no approvals; auto-merge is allowed; "allow update branch" is off. The bump workflow exits when its pull request falls behind `main` (its merge-state loop), and it runs on every merged pull request to `main`. CI runs only on pull requests to `main`.

## 9. Pending decisions

1. **Manual tests.** Recommendation: the sprint-complete issue lists every unchecked manual test from the sprint's merged pull requests, and the person runs them after the sprint.
2. **Attribution.** Recommendation: each session sets the person as commit author, as `AGENTS.md` requires, and the GitHub App pushes and opens pull requests. Pull requests then show the App as their author.
3. **Bump pull request auto-merge.** Recommendation: yes, as a `refactor/` pull request ahead of pull request 2.
4. **Cap values** in section 5.6. Recommendation: accept them for the dry run and adjust after the first real sprint.

## Decisions Log

- 2026-12-03: The four recommendations in section 9 are accepted.
- 2026-12-03: The check that fails a pull request adding a second sprint folder while another sprint is active moves from pull request 1 to pull request 2, because it reads pull request state from GitHub, which the controller script reads and the validator does not.
- 2026-12-04: Pull request 2 departs from sections 4 and 5 in these ways, each simpler or forced by documentation read on 2026-12-04:
  - GitHub's dispatch call returns the new run, so a running session marks a task as running, and the sprint controller creates no branch at dispatch. A session's workflow pushes its branch at the end.
  - Sessions run the Claude Code command line, not the Claude Code GitHub Action, and hold no GitHub credential. A second job of the session workflow, on another runner, publishes their commits, pull request text, plan-change issues, and follow-up issues with the App token.
  - The sprint controller reads only pull requests whose head branch is in this repository.
  - A task or replan pull request that can merge at once merges directly, and auto-merge covers one whose checks still run. A replan pull request that fails a check or conflicts closes, and a new replan runs.
  - The bump workflow skips a pull request merged while a sprint was active, judged at the merge time.
  - The publish job opens a plan-change issue in place of a session commit that changes a file under `.github/` or a script that runs with the sprint secrets, so a session never reaches a secret through a pull request's own workflow files or through unreviewed code on `main`.
  - One sprint-session skill holds the four modes, in place of three skills.
  - A conflict session merges `main` into the branch, so no open pull request takes a force push.
  - Sessions authenticate with a Claude subscription token, as the person chose. The App token step reads the App's Client ID, because the App ID input is deprecated.
  - A `sprint-complete` issue ends a sprint; a sprint folder without one is the active sprint.
  - Closing a halt issue restarts the counts behind the session and replan caps, so a sprint halted at a cap can resume.
  - An open pull request holds its task's area as well as a running session does.
  - The commit author of a session is the repository owner, with GitHub's no-reply address.
  - The App holds no Workflows permission, and the sprint secrets sit in environments that serve only runs on `main`, so code that runs with the App token cannot reach a secret through a new workflow file. The session job's environment holds the Claude token alone.
- 2026-12-04: The dry run passed in about eight minutes, with no halt: the sprint controller started the three sessions at once, updated the branch of the task pull request that fell behind `main`, ran a replan after the plan-change issue, opened the sprint-complete issue, and started the end bump. The session wrote the plan-change issue itself, so the publish step's protected-path check did not act. Its folder and scratch files are removed.
- 2026-12-07: A sprint session that stops on the Claude usage limit makes the publish job open a halt issue, so the sessions after it do not use up the attempt and replan caps. Closing a halt issue also restarts each task's attempt count.
- 2026-12-09: A task whose goal already holds on `main` ends with a no-change result: a comment on the plan's pull request that the publish job posts and the sprint controller reads as done. Before, such a task could end only through a replan that dropped it.
- 2026-12-09: The sprint controller closes a halt issue for the 5-hour usage limit at its first pass after the reset time the limit message holds, at most 3 times a sprint, and the counts restart as when a person closes it. A monthly spend limit, a reset time the controller cannot read, a halt issue a person opened, and a halt issue that holds a comment, such as one a person reopened after the controller closed it, stay open for a person. The hourly backstop pass stays hourly, so a resume can come up to an hour after the reset.
- 2026-12-12: The sprint dashboard, titled `Sprint: <slug>`, is a sprint's one issue apart from plan-change and follow-up issues. A halt adds the `sprint-halt` label to it and posts the cause as a comment there, since GitHub's notification documentation lists comments, not label changes, among the events that notify a subscriber. Removing the label ends the halt and restarts the counts. The pass that completes the sprint lists the sprint's manual tests on the sprint dashboard and closes it with the `sprint-complete` label, which ends the sprint. The issues of sprints that finished before this change take the same form, so the sprint controller reads one form alone.
