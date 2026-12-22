---
plan_version: 2
---

# Sprint: lessons from the cell-reading-defects sprint

## Intent

The product manager watched the cell-reading-defects sprint run on 2026-12-10. Its four tasks merged in under an hour, but the sprint lost 23 minutes, three task sessions, and four replan sessions to faults in the sprint's own tooling, and the sprint dashboard was hard to read. This sprint fixes what that watch found:

- Six sessions failed in 9 minutes because the sprint's Claude sign-in had expired. The sprint controller counted each as a failed attempt, opened a plan-change issue that blamed the plan, and halted only at the replan cap.
- A controller pass ran in the second between a replan pull request's merge and GitHub's closing of its plan-change issue, and started a second replan. It found nothing to do and used one of three replan sessions.
- The test page check failed on section 25's grid when one run pressed section 2 first ([#1021](https://github.com/ArieFisher/dynamic-rounding/issues/1021)). The sprint routed around it; the fault is not established.
- The dashboard's blue link text vanished on the blue fill of a ready task. A task held by its area showed as ready, although it could not start. Start and end times repeated from one task to the next. A node read "run, run, run, run, run" above "attempts: 1 of 3".
- One session's logged result was a 3-second turn that a timer started after the work was done, so the log lost the session's summary.
- A session listed a manual test that the test page check already ran.
- The file check and the vocabulary check print nothing on a pass, so a session could not tell whether they ran.

Seven of the ten planned tasks edit a path that the publish step of the sprint session workflow lists as protected: the workflows, the sprint controller, the sprint plan check, and the sprint skills. The publish step publishes no commit that changes one, so a sprint session cannot deliver those tasks ([#1032](https://github.com/ArieFisher/dynamic-rounding/issues/1032)). Plan version 2 keeps the three tasks a session can deliver. A person makes the other seven directly on `main`, from the design below.

Once this sprint merges, the file check and the vocabulary check print a line on a pass, and one run of the test page check passes on sections 2 and 25 together.

## Out of this sprint

- Seven tasks, for a person to make on `main` in this order, each with its design below: `sign-in-halt`, `replan-race`, `session-summary`, `manual-test-pointer`, `drop-areas`, `dashboard-look`, `dashboard-sessions`. Plan version 1 holds their goals and acceptance tests, in git history. A later sprint can plan them again once a person has changed the protected-path rule or chosen to keep it.

- The turn count and duration the dashboard reports for a session. They come from the session's last result, so the trailing-period session reported 2 turns and 3 seconds. `session-summary` keeps the summary; counting every turn needs a source the session workflow does not read today.

## Decisions

Set by the product manager on 2026-12-10, except where a decision states it is recommended. The product manager approves them all by merging this plan.

- **Dashboard fills.** Done is pale green, in progress pale amber, each with dark text; ready is a white fill with a thick blue border. GitHub draws a node's link in its own blue, and the link text vanished on the old blue fill. Rejected: links in a list under the chart, which takes one more step to open a task.
- **Legend wording.** "Amber: a sprint session is running, or a pull request is open." The old line paired "runs" with "is open".
- **Areas give way to dependencies.** Two tasks that would edit the same files form a chain of dependencies, so the dependency graph shows the order they run in. Rejected: a box per area on the dashboard, which shows which tasks cannot run together but not their order, and keeps two kinds of wait. Rejected: a line on a held task naming the task it waits for, which an arrow now shows.
- **Chain order.** The plan writer orders a chain, risky work first, and alphabetical order when nothing argues otherwise. Recommended.
- **Times.** One duration per node: `3 min.` for a done task, `2 min ...` for an in-progress task. The `1 h 5 min.` form from 60 minutes on is recommended.
- **Sessions.** `sessions: run ❌; replan ✅; run ✅`, counting from the last halt, with no attempts line.
- **Table pillbox offset.** A spike first; the fix task depends on its verdict.
- **Manual tests.** A pointer in the sprint-session skill to the rule in `AGENTS.md`, with no new check.
- **Sign-in failure halt text and check pass lines.** Recommended; each task file states the text.

## Design

### Areas give way to dependencies

An area today holds one fact: tasks that would edit the same files must not run at once. The controller then runs a held task when the area frees, in the order it reads the task files, which is alphabetical because it reads them from `git ls-tree`. The last sprint followed that order: `plugin-line-break` ran before `trailing-period`. The dependency graph showed neither the hold nor the order.

A dependency holds the same fact and shows it. It waits for a merge, where an area waits for no running session and no open pull request; in a chain both end at the same merge. A task that fails stops its chain, where an area would let the next task of the area start; but while any plan-change issue is open the controller starts no task at all, so the chain loses nothing.

`drop-areas` removes the `area` key from the task format, the controller's area test, the vocabulary row, and the sprint-plan skill's advice on areas, which becomes advice on chains. Sprint folders already on `main` that carry `area` are historical records and stay as written.

### The dashboard

All of it sits in one function of the sprint controller, which builds the issue body. Two tasks change it, split by the data each reads: `dashboard-look` reads what the controller reads today (state, first session time, end time), and `dashboard-sessions` reads each session's outcome, which the controller does not read today.

A replan answers every open plan-change issue at once. A plan-change issue the controller opens names its task in its title; one a session opens does not, but the session run that opened it names the task. `dashboard-sessions` shows a replan on each task it can tie to an answered issue that way.

### Sign-in failure

The session workflow detects the usage limit from the result's text, because Claude Code's headless documentation, read on 2026-12-09, holds no field for it. The sign-in failure in the last sprint carried fields: `api_error_status` 401 and `api_error_type` `authentication_error`. `sign-in-halt` reads them, and the session confirms against Claude Code's documentation that they are documented; where they are not, the step matches the text `Failed to authenticate`, as the usage-limit step matches its text. A halt resets attempt and session counts when a person closes it, so the sessions that failed to sign in cost nothing afterwards.

### Replan race

Step 1 of a controller pass dispatches a replan when a plan-change issue is open, no replan runs, and no replan pull request is open. A merged replan pull request is in none of those lists for the second before GitHub closes its issues. `replan-race` adds one test: a merged pull request whose branch is the replan branch for the next plan version means the replan already merged.

### Session summary

The session workflow logs the result of the session's last turn. A session that sets a timer, or waits on a background task, can end on a later short turn whose result replaces the summary. `session-summary` has the session write its summary to a file that the workflow prints, so the summary survives whatever turn ends the session. Rejected: forbidding timers in a sprint session, which needs a claim about Claude Code's tools that no one has checked.

### Check output

Both checks exit 0 on a pass with no output. A git hook and the sprint session run both. `check-pass-line` adds one line on standard output; failures already print on standard error.

### Table pillbox offset

The spike answers whether a person sees the offset, whether the table pillbox view repositions after the layout shift, and whether the check reads the spot the way the view computes it. The fix task depends on the verdict and states its goal as an outcome, so it holds whichever fix the verdict names.

### The controller changes during the sprint

Five tasks change the sprint controller or the session workflow that run this sprint. Each merges to `main`, and the next pass runs the changed code. A change that breaks a pass halts the sprint with the error, and a person fixes it on `main`. The chain below keeps two such changes from running at once.

### Three tasks

- `check-pass-line` edits the two checks alone and depends on nothing. Neither check is on the publish step's protected list.
- `pillbox-offset-fix` depends on `pillbox-offset-spike`. The spike changes `docs/research/` alone; the fix changes the extension or the test page check.
- The seven moved tasks stay out because each changes a protected path: the workflows (`sign-in-halt`, `session-summary`), the sprint controller (`sign-in-halt`, `replan-race`, `drop-areas`, `dashboard-look`, `dashboard-sessions`), the sprint plan check (`drop-areas`), or `.agents/` (`session-summary`, `manual-test-pointer`, `drop-areas`).

## Simplicity

Line counts are estimates, read from the code on `main` at 649c139, not from a prototype.

1. **Size.** The three planned tasks change two checks by about 4 lines and the fix task's size waits on the verdict. The estimates below are for the seven moved tasks. The controller grows by about 35 code lines and the workflow by about 15; the plan check, the controller, the skill, and the vocabulary each lose their area lines; the two checks grow by about 4 lines; the fix task's size waits on the verdict.
   - `drop-areas`: the `area` key and its field in the plan check, 2 lines; the controller's area test, 3 lines and 1 comment line; 2 controller test cases and about 9 plan check test lines that set an area; the vocabulary row; one skill bullet rewritten.
   - `dashboard-look`: three fill values change; two clock-time lines give way to one duration line, about 6 lines, and the clock-time formatter loses its only caller (item 4).
   - `dashboard-sessions`: reading each session's outcome and writing the line, about 20 lines; the mode list and attempts line, about 3 lines, come out.
   - `sign-in-halt`: a detection step of about 8 lines beside the usage-limit step, and a halt body of about 3 lines.
   - `replan-race`: one condition, about 3 lines.
   - `session-summary`: one workflow step of about 5 lines and one skill line.
   - `check-pass-line`: two lines in each check.
2. **Duplicates.** An area and a dependency each make a task wait; `drop-areas` keeps the dependency alone. The usage-limit step and the sign-in step each read the session's result for one halt kind; `sign-in-halt` shares the reading of the result and the halt path, so the two differ only in what they match. No `refactor/` pull request goes first.
3. **Removals.** The area key, the attempts line, and the clock times leave. The dashboard keeps its session counts at the foot, because the session cap reads them.
4. **Orphans.** The `area` field the plan check returns has one reader, the controller's area test; `drop-areas` removes both. The Eastern Time formatter serves the dashboard's start and end lines alone, besides its own test cases; `dashboard-look` removes it, its export, and its test cases.
5. **Bounds.** No wait, retry, or queue is added. The session line lists the sessions since the last halt, at most the session cap per task times the task count, 3 times 10 for this sprint.
6. **Current behavior.** Read on `main` at 649c139 and in the cell-reading-defects sprint's logs:
   - The six failed sessions of that sprint each ended with the result "Failed to authenticate. API Error: 401 OAuth access token is invalid.", read from each run's session log.
   - The usage-limit step matches only `You've hit your … limit`; nothing else halts on a session's failure.
   - The replan pull request #1022 merged at 06:37:25 UTC; issue #1021 closed at 06:37:26; a replan session for plan version 2 started at 06:37:27 and reported "No replan was needed".
   - The state function returns `ready` when every dependency is done, before the area test.
   - The plan check reads task files from `git ls-tree`, whose output is sorted by path, and the controller dispatches ready tasks in that order.
   - While a plan-change issue is open, step 3 of a controller pass dispatches no task.
   - The dashboard fills hold `#1a7f37`, `#9a6700`, and `#0969da` with white text; the comment above the link style states that a link takes its node's text color.
   - The trailing-period session's logged result began "That wakeup was my fallback timer", with 2 turns and 3 seconds.
   - Both checks end a pass with `exit 0` and no output.
   - #1021: `check-test-page.js 2 25` failed four runs of four on section 25's grid, per the session that opened it.

## Dependency graph

```mermaid
flowchart TD
  t_check_pass_line["check-pass-line"]
  t_pillbox_offset_fix["pillbox-offset-fix"]
  t_pillbox_offset_spike["pillbox-offset-spike"]
  t_pillbox_offset_spike --> t_pillbox_offset_fix
```
