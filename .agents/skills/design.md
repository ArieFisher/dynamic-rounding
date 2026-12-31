# Skills design document

This document holds the principles, the decisions, and the approach behind the skills in this folder, for someone about to change a skill or run one. The skills are meant to serve other projects too, so nothing here covers the product they build; [docs/design.md](../../docs/design.md) covers it.

## Principles

- **Rest no rule on a prediction.** No rule may depend on how long a task will take, or on which lines or test files a session will edit. Why: no session has written the change when the plan is made, so the prediction is fragile, and every rule built on it is too. Rest a rule on what the plan states, such as the files a task names, or on what a finished run recorded.
- **End every sprint with a retrospective.** It runs after a sprint with no failure too. Why: a sprint can finish cleanly and still show a rule that has gone stale.
- **Read the decisions before proposing a change.** A proposal that a row under [Decisions](#decisions) rejects gets no issue, no retrospective entry, and no recommendation in chat. The exception is a proposal whose row's reason no longer holds, and it states what changed. Why: a session starts with no memory of earlier ones, so a decision held only in a closed issue comes back as a new idea.

## Decisions

Each row is a choice the product manager made. When the product manager accepts or rejects a proposal about the skills or the sprints, add its row in the same session. The [decisions log](../../docs/sprint-plans/0929-autonomous-sprints.md#decisions-log) of the first sprint design holds the choices made up to 2026-12-12.

| Date | Proposal | Decision | Reason |
| --- | --- | --- | --- |
| 2026-12-28 | Run refactor passes of different files side by side | Accepted | Five chained passes held no conflict between any two of them. [#1257](https://github.com/ArieFisher/dynamic-rounding/issues/1257) |
| 2026-12-29 | Chain two tasks only where they are expected to edit the same lines | Rejected | It rests on predicting the lines each task will edit. Tasks that edit the same files stay chained, and the longer wait is accepted. [#1322](https://github.com/ArieFisher/dynamic-rounding/issues/1322) |
| 2026-12-29 | Chain refactor passes whose files feed the same generated library | Rejected | A check now stops one file's function from replacing another's, which was the reason for the chain. [#1326](https://github.com/ArieFisher/dynamic-rounding/issues/1326) |
| 2026-12-29 | Join small neighboring tasks of a chain | Accepted | Each task adds a fixed cost. [#1352](https://github.com/ArieFisher/dynamic-rounding/issues/1352) |
| 2026-12-30 | Give each shared test file to one task | Rejected | It rests on predicting the test files each task will edit. A conflict session resolves an overlap when it happens. [#1382](https://github.com/ArieFisher/dynamic-rounding/issues/1382) |
| 2026-12-31 | Plan a sprint around its longest task | Rejected | It rests on predicting how long each task takes. [#1401](https://github.com/ArieFisher/dynamic-rounding/issues/1401) |
| 2026-12-31 | Chain tasks that change the same section of the design document | Rejected | It rests on predicting the sections each task will edit. A conflict session resolves an overlap when it happens. [#1119](https://github.com/ArieFisher/dynamic-rounding/issues/1119) |
| 2026-12-31 | Always run refactor passes of different files side by side, in place of chaining two expected to edit the same lines | Accepted | The exception rested on predicting the lines each pass will edit. Ten passes side by side took 26 minutes and had two conflicts, which conflict sessions resolved; ten in a chain took 1 hour 28 minutes. [Sprint 1363](../../docs/sprint-plans/1363-refactor-after-sealing/sprint.md) |

## Approach

1. **Plan.** The sprint-plan skill turns a request into a sprint folder with one file per task. The product manager approves the plan by merging it.
2. **Run.** The sprint controller starts one sprint session per task, and the sprint-session skill tells the session what to do. A session knows only the repository and its task file, so every rule it needs is in one of them.
3. **Review.** Inside its session, each task runs the cleanup-review skill and then an independent reviewer.
4. **Learn.** The retrospective session reads what the sprint recorded and proposes changes. The product manager decides, and the decision becomes a row above.

The refactor skill runs alone or as a sprint's tasks.

## What the skills need from a project

Copying this folder to another project is not enough. The skills also read these parts of this repository:

- **Conventions:** `AGENTS.md`, and the guides in `docs/conventions/`.
- **Product documents:** `docs/design.md` and `docs/vocabulary.md`.
- **Sprint tooling:** the sprint scripts in `scripts/`, and the sprint workflows in `.github/workflows/`.
