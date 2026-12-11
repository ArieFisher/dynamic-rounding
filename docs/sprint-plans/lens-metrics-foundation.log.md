# Sprint log: lens-metrics-foundation

Historical record. No one watched the sprint as it ran; this log was written after it halted on 2026-12-11, from the issues, pull requests, workflow runs, session logs, and the dashboard history. Times are UTC.

Plan: [docs/sprint-plans/lens-metrics-foundation/sprint.md](lens-metrics-foundation/sprint.md), plan version 1 in [#1048](https://github.com/ArieFisher/dynamic-rounding/pull/1048). Sprint dashboard: [#1050](https://github.com/ArieFisher/dynamic-rounding/issues/1050).

## Timeline

- 20:19 The plan merged. The sprint controller opened the sprint dashboard and started a run session for `metrics-module` on Claude Code.
- 20:26 `metrics-module` merged ([#1051](https://github.com/ArieFisher/dynamic-rounding/pull/1051)): 54 of 80 turns, 4 minutes. The sprint controller started `metrics-widget` on Claude Code and `metrics-in-model` on opencode.
- 20:33 `metrics-widget` merged ([#1052](https://github.com/ArieFisher/dynamic-rounding/pull/1052)): 57 of 80 turns, 4 minutes.
- 20:34 The first `metrics-in-model` session ended at the turn cap and published nothing. A second session started.
- 20:42 The second session committed its work, ended at the turn cap before it wrote its pull request text, and published nothing. A third session started. The sprint controller wrote the last version of the sprint dashboard.
- 20:47 The product manager opened [#1053](https://github.com/ArieFisher/dynamic-rounding/issues/1053) with changes to the sprint dashboard's text.
- 20:51 The third session ended at the turn cap and published nothing. The sprint controller opened the stalled halt [#1054](https://github.com/ArieFisher/dynamic-rounding/issues/1054).

Totals: 32 minutes from the plan's merge to the halt. Five sessions in run mode: two published, three failed. Two of five tasks merged. `metrics-redraw` and `lens-choice` wait on `metrics-in-model`.

## Lessons

1. **The opencode sessions ran out of turns.** Each of the three `metrics-in-model` sessions, on opencode with DeepSeek V4.1 Flash at high effort, used all 80 turns. The two Claude Code sessions used 54 and 57 turns on tasks of a similar size. Cost: three sessions, about 24 minutes, and a halt.
2. **The publish step dropped finished work.** The second session committed 9 files (+358, −36 lines), then reached the turn cap before it wrote its pull request text. The publish step publishes a run session's commits only with that text, so it published nothing. The sprint-session skill does not tell a session to write its pull request text before it runs out of turns.
3. **Each attempt starts again from `main`.** The second and third sessions both started from the same commit on `main`, so the third session redid the work the second session had committed.
4. **The stalled halt names the wrong cause.** #1054 gives an expired Claude sign-in or an empty DeepInfra balance as possible causes. The sessions ran and ended at the turn cap. The session workflow already records a session that ends at the turn cap in its session statistics, and the halt text does not read it.
5. **A task stays on one agent.** All three `metrics-in-model` sessions ran on opencode, so no attempt tried Claude Code, which finished both other tasks. The sprint controller's header comment states this behavior as intended.
6. **The first opencode session ended with incoherent text.** Its last text invented a "user has interrupted" message, then refused to help. Nothing in the session's input held that text.
7. **The sprint dashboard does not show the halt.** The pass that halts leaves the dashboard as it stands, so its last version (20:42) shows two failed sessions. It does not show the third session or the halt.
8. **The sprint dashboard's text is hard to read.** #1053 asks to move the legend to the bottom, add headings, and explain or remove the line of session counts against their caps.
