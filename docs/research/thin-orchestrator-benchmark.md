# Thin orchestrator agent for the refactor skill: benchmark

Status: historical record, 2026-12-20. It holds one benchmark of a version of the refactor skill whose orchestrator agent reads no file, against the refactor skill on main at that date. The version under test lived on a branch that was deleted after the benchmark; the section "The version under test" holds what it changed.

## Verdict

Keep the refactor skill's current design. The thin version cut the orchestrator agent's own tokens and halved how fast its context grew per file, but the orchestrator agent uses about a tenth of a run's tokens. The fix passes the thin version moves to subagents cost more than that saving. At 3 files the thin version cost 4% more, used 6% more tokens, and took longer, with the same findings and every test suite passing.

The saving grows with the count of files in a run, so the thin version is worth testing again only for batches larger than the skill's 10-file cap.

## Question

Each turn of the orchestrator agent reads its whole conversation again. In the skill on main, the orchestrator agent makes each review's fixes itself, so the lines it reads stay in its conversation for every later turn. Does an orchestrator agent that holds only short subagent replies make a run cheaper, at the same findings?

## The version under test

- The review subagent and the check subagent write their findings to a review file and reply with a verdict and counts alone.
- The orchestrator agent sends the review file to the file's action subagent as a follow-up message, and the action subagent makes the fixes and reverts. The check subagent makes the fixes from its own review file on a follow-up message.
- The orchestrator agent reads no input file, findings file, review file, or diff before the chat reply.

## Setup

[Workflow run 50559460774](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50559460774): the benchmark workflow, with the skill branch input that [ArieFisher/dynamic-rounding#1172](https://github.com/ArieFisher/dynamic-rounding/pull/1172) added. Both runs inputs were Claude Code on Opus 5.5 at high effort: 5 sessions on main's skill and 5 on the thin version, each on `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, and `chrome-extension/core/ladder.js`, in `full` mode. The benchmark report and each session's output sit on the `persist/benchmark-skill-results` branch, in the folder `2026-12-20-refactor-50559460774`.

## Results

Averages per session. The orchestrator agent's figures come from the cost report in each session's output file, and the rest from the benchmark report.

| | Main's skill | Thin version |
| --- | --- | --- |
| Time | 20.2 min | 27 min |
| Cost at list prices | $11.36 | $11.81 |
| Tokens, whole run | 19.1M | 20.2M |
| Orchestrator agent tokens, first pass | 1.46M | 1.01M |
| Orchestrator agent tokens, first pass and fix passes | 2.22M | 2.06M |
| Orchestrator agent's context at the third file's start, against the first | +21k | +11k |
| Group A findings found | 24.8 | 26.4 |
| Group B findings found | 5.2 | 6.2 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |

The pool held 102 counted Group A findings and 25 counted Group B findings. Each combination's sessions together found 72 of the Group A findings, and a gap of one or two findings per session sits within the spread of 5 sessions.

## Why the thin version took longer

Claude Code runs a subagent's follow-up message in the background. Two thin-version sessions waited for the result with fixed sleeps: session 8 slept 12.5 minutes over 5 follow-up messages, and session 9 slept 5.4 minutes over 6. The other three thin-version sessions sent follow-up messages without sleeping. Of main's sessions, one sent a follow-up message and slept 1 minute. How found: the tool calls in each session's log.

Without the sleeps, the thin version averages about 23.4 minutes (estimate: the sleep time subtracted). The rest of the gap matches its extra fix rounds: a thin-version session sent up to 6 follow-up messages, and a session on main's skill at most 1. A rule to wait for each follow-up message's reply, never with a fixed sleep, would remove the sleeps in either version.

## A finding about the skill on main

7 of 10 sessions reported a step not followed. In 6 of them, in both versions, the step was "give it this section": each section addressed to the review subagent and the check subagent also holds text for the orchestrator agent, and the sessions passed each subagent its own part alone. [ArieFisher/dynamic-rounding#1173](https://github.com/ArieFisher/dynamic-rounding/pull/1173) states the text each subagent gets, and gives both subagents the definitions of Group A and Group B.
