# Sprint log: sprint-lessons

Historical record. The product manager watched the sprint run on 2026-12-10. Times are UTC.

Plan: [docs/sprint-plans/1029-sprint-lessons/sprint.md](1029-sprint-lessons/sprint.md), plan version 1 in [#1029](https://github.com/ArieFisher/dynamic-rounding/pull/1029), plan version 2 in [#1034](https://github.com/ArieFisher/dynamic-rounding/pull/1034).

## Timeline

- 07:28 The plan merged. The sprint controller started three run sessions: `check-pass-line`, `pillbox-offset-spike`, and `sign-in-halt`.
- 07:30 The `sign-in-halt` session found that its task needs the session workflow and the sprint controller, two protected paths. It committed nothing and wrote a plan-change file, which became [#1032](https://github.com/ArieFisher/dynamic-rounding/issues/1032). The issue holds a design for the sign-in halt.
- 07:31 `check-pass-line` merged ([#1031](https://github.com/ArieFisher/dynamic-rounding/pull/1031)). A replan session started.
- 07:34 The replan merged ([#1034](https://github.com/ArieFisher/dynamic-rounding/pull/1034)). It kept three tasks and moved seven to a person. No second replan started.
- 07:35 The spike merged ([#1033](https://github.com/ArieFisher/dynamic-rounding/pull/1033)) once the sprint controller updated its branch. The fix session started.
- 07:39 The fix merged ([#1036](https://github.com/ArieFisher/dynamic-rounding/pull/1036)), with follow-up [#1035](https://github.com/ArieFisher/dynamic-rounding/issues/1035). The sprint dashboard closed and the sprint-complete issue opened ([#1037](https://github.com/ArieFisher/dynamic-rounding/issues/1037)).

Totals: 11 minutes, four sessions in run mode and one in replan mode, no failed session, no halt. Three of ten planned tasks merged.

## Lessons

1. **The plan gave sprint sessions tasks that need protected paths.** Seven of ten tasks edit the session workflow, the sprint controller, the sprint plan check, or a sprint skill. The publish step of the sprint session workflow publishes no commit that changes one. The sprint-plan skill does not mention protected paths, and the sprint plan check does not test for them. Cost: one run session and one replan session, about 5 minutes. The plan-change issue listed six of the seven tasks; the replan listed all seven.
2. **Work a replan moves to a person has no tracker.** The replan's manual test "Decide who makes the seven moved tasks" does not reach the sprint-complete issue, which lists the manual tests of task pull requests alone. Neither the sprint dashboard nor the sprint-complete issue names the seven tasks, so the sprint ended complete with seven of ten goals undone.
3. **The fix added a cost that grows with the count of tables, and deferred it.** In #1036, a resize of any registered table repositions every table pillbox. The reviewer found the cost, and the session routed it to a follow-up issue instead of fixing it in the change.
4. **Pull request bodies drift from the rules in `AGENTS.md`.** #1036 holds an unchecked box that states no manual test is needed, and the sprint-complete issue lists it as a manual test. #1036 also holds two `Follow-ups:` lines, one with placeholder text. #1031 holds no `Review: approved` line.
5. **One plan-change issue holds every task.** `pillbox-offset-fix` touched no protected path and waited about 4 minutes for a replan about other tasks. The plan states this behavior as intended.
6. **The replan race did not recur.** The replan merged at 07:34:17 and GitHub closed #1032 at 07:34:18, and no second replan started. The race depends on timing, and its fix was one of the seven moved tasks.
