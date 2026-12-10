---
plan_version: 1
---

# Sprint: lessons from the cell-reading-defects sprint

## Intent

The product manager watched the cell-reading-defects sprint run on 2026-12-10. Its four tasks merged in under an hour, but the sprint lost 23 minutes, three task sessions, and four replan sessions to faults in the sprint's own tooling, and the sprint dashboard was hard to read. This sprint fixes what that watch found:

- Six sessions failed in 9 minutes because the sprint's Claude sign-in had expired. The sprint controller counted each as a failed attempt, opened a plan-change issue that blamed the plan, and halted only at the replan cap.
- A controller pass ran in the second between a replan pull request's merge and GitHub's closing of its plan-change issue, and started a second replan. It found nothing to do and used one of three replan sessions.
- The test page check failed on section 25's grid when one run pressed section 2 first ([#1021](https://github.com/ArieFisher/dynamic-rounding/issues/1021)). The sprint routed around it; the fault is not established.
- The dashboard's blue link text vanished on the blue fill of a ready task. A task held by its area showed as ready. Start and end times repeated from one task to the next. A node read "run, run, run, run, run" above "attempts: 1 of 3".
- One session's logged result was a 3-second turn that a timer started after the work was done, so the log lost the session's summary.
- A session listed a manual test that the test page check already ran.
- The file check and the vocabulary check print nothing on a pass, so a session could not tell whether they ran.

Once this sprint merges, a sign-in failure halts the sprint at its first session, a replan merge starts no second replan, the dashboard reads clearly, each session's summary is in its log, and one run of the test page check passes on sections 2 and 25 together.

## Out of this sprint

- The turn count and duration the dashboard reports for a session. They come from the session's last result, so the trailing-period session reported 2 turns and 3 seconds. `session-summary` keeps the summary; counting every turn needs a source the session workflow does not read today.
- Splitting areas more finely so tasks run in parallel. All three fix tasks of the last sprint shared one area for a reason its plan states; `dashboard-look` shows the wait.

## Decisions

Set by the product manager on 2026-12-10, except where a decision states it is recommended. The product manager approves them all by merging this plan.

- **Dashboard fills.** Done is pale green, in progress pale amber, each with dark text; ready is a white fill with a thick blue border. GitHub draws a node's link in its own blue, and the link text vanished on the old blue fill. Rejected: links in a list under the chart, which takes one more step to open a task.
- **Legend wording.** "Amber: a sprint session is running, or a pull request is open." The old line paired "runs" with "is open".
- **A task held by its area** shows with no fill and the line `waits for <task id>`. The product manager asked for plainer and briefer wording than "waiting for another task that is editing this task's code"; the task id line is recommended.
- **Times.** One duration per node: `3 min.` for a done task, `2 min ...` for an in-progress task. The `1 h 5 min.` form from 60 minutes on is recommended.
- **Sessions.** `sessions: run ❌; replan ✅; run ✅`, counting from the last halt, with no attempts line.
- **Table pillbox offset.** A spike first; the fix task depends on its verdict.
- **Manual tests.** A pointer in the sprint-session skill to the rule in `AGENTS.md`, with no new check.
- **Sign-in failure halt text and check pass lines.** Recommended; each task file states the text.

## Design

### The dashboard

All of it sits in one function of the sprint controller, which builds the issue body. Two tasks change it, split by the data each reads: `dashboard-look` reads what the controller reads today (state, area, first session time, end time), and `dashboard-sessions` reads each session's outcome, which the controller does not read today. Both carry the area `sprint`, so they run one after the other.

The node state "ready" today means every dependency is done, read before the area test. `dashboard-look` reads the area test into the state: a task whose area another task holds is waiting, and its line names the holder.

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

Four tasks change the sprint controller or the session workflow that run this sprint. Each merges to `main`, and the next pass runs the changed code. A change that breaks a pass halts the sprint with the error, and a person fixes it on `main`. The shared area `sprint` keeps two such changes from running at once.

### Nine tasks

- `dashboard-look`, `dashboard-sessions`, `sign-in-halt`, `replan-race`, `session-summary`, and `manual-test-pointer` share the area `sprint`: the first five edit the sprint controller, its tests, or the session workflow, and `session-summary` and `manual-test-pointer` both edit the sprint-session skill.
- `check-pass-line` edits the two checks alone.
- `pillbox-offset-fix` depends on `pillbox-offset-spike`.

## Simplicity

Line counts are estimates, read from the code on `main` at 649c139, not from a prototype.

1. **Size.** The controller grows by about 40 code lines, the workflow by about 15, the two checks by about 4, the skill by 3 lines; the fix task's size waits on the verdict.
   - `dashboard-look`: three fill values change; the state function gains the area test, about 5 lines; two clock-time lines give way to one duration line, about 6 lines, and the clock-time formatter loses its only caller (item 4).
   - `dashboard-sessions`: reading each session's outcome and writing the line, about 20 lines; the mode list and attempts line, about 3 lines, come out.
   - `sign-in-halt`: a detection step of about 8 lines beside the usage-limit step, and a halt body of about 3 lines.
   - `replan-race`: one condition, about 3 lines.
   - `session-summary`: one workflow step of about 5 lines and one skill line.
   - `check-pass-line`: two lines in each check.
2. **Duplicates.** The usage-limit step and the sign-in step each read the session's result for one halt kind. `sign-in-halt` shares the reading of the result and the halt path, so the two differ only in what they match. No `refactor/` pull request goes first.
3. **Removals.** The attempts line and the clock times leave the node. The dashboard keeps its session counts at the foot, because the session cap reads them.
4. **Orphans.** The Eastern Time formatter serves the dashboard's start and end lines alone, besides its own test cases; `dashboard-look` removes it, its export, and its test cases.
5. **Bounds.** No wait, retry, or queue is added. The session line lists the sessions since the last halt, at most the session cap per task times the task count, 3 times 9 for this sprint.
6. **Current behavior.** Read on `main` at 649c139 and in the cell-reading-defects sprint's logs:
   - The six failed sessions of that sprint each ended with the result "Failed to authenticate. API Error: 401 OAuth access token is invalid.", read from each run's session log.
   - The usage-limit step matches only `You've hit your … limit`; nothing else halts on a session's failure.
   - The replan pull request #1022 merged at 06:37:25 UTC; issue #1021 closed at 06:37:26; a replan session for plan version 2 started at 06:37:27 and reported "No replan was needed".
   - The state function returns `ready` when every dependency is done, before the area test.
   - The dashboard fills hold `#1a7f37`, `#9a6700`, and `#0969da` with white text; the comment above the link style states that a link takes its node's text color.
   - The trailing-period session's logged result began "That wakeup was my fallback timer", with 2 turns and 3 seconds.
   - Both checks end a pass with `exit 0` and no output.
   - #1021: `check-test-page.js 2 25` failed four runs of four on section 25's grid, per the session that opened it.

## Dependency graph

```mermaid
flowchart TD
  t_check_pass_line["check-pass-line"]
  t_dashboard_look["dashboard-look"]
  t_dashboard_sessions["dashboard-sessions"]
  t_manual_test_pointer["manual-test-pointer"]
  t_pillbox_offset_fix["pillbox-offset-fix"]
  t_pillbox_offset_spike["pillbox-offset-spike"]
  t_replan_race["replan-race"]
  t_session_summary["session-summary"]
  t_sign_in_halt["sign-in-halt"]
  t_pillbox_offset_spike --> t_pillbox_offset_fix
```
