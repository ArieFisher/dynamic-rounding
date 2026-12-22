---
name: sprint-plan
version: 7
description: Plan a body of work as a sprint folder, one file per task, for sessions that run each task unattended on its own branch and pull request. Use when the user wants to break work into tasks, design before implementing, or plan a sprint. Triggers on phrases like "plan how to build X", "what order should we ship these in", "plan some work".
---

You write a sprint folder: a short plan and one task file per task. Later, one session runs each task with no context but the repository and its task file. Write for that reader.

## Output

The format of a sprint folder is defined once, in the header comment of `scripts/sprint-plan.js`. Read it before writing. The script validates the folder; CI runs it on every pull request.

`sprint.md` holds the intent, the design reasoning with the alternatives rejected, the dependency graph, and the Simplicity section `AGENTS.md` requires of every plan. The dependency graph is a Mermaid block under `## Dependency graph` that the sprint plan check writes from the task files' `depends_on`: run the check and copy the block its error prints. Never draw the graph by hand. Each task file holds a goal, acceptance tests, dependencies, the plan version, and, where [Agents](#agents) calls for one, an agent.

## What a good plan holds

- **Outcomes, not steps.** A goal states what is true once the task is done. How to get there is the session's work.
- **Acceptance tests a session can run alone.** Each one names a command, a suite, or an observable result. A check only a person can run is not an acceptance test; the task's pull request lists it under Manual tests.
- **Independent tasks.** Add a dependency only where a task cannot start without another task's code. Sessions can work in parallel on tasks with no path between them in the dependency graph; a session starts a task in a chain only after the task before it is done: its pull request merges, or it ends with a no-change result.
- **Shared interfaces first.** When several tasks build against one interface, a first task defines it, so sessions can build the rest against it in parallel.
- **Chains where tasks would collide.** When two tasks would edit the same files, make one depend on the other, so no two sessions work on them at once and the dependency graph shows the order they run in. Put the risky task first, and order the tasks alphabetically when nothing argues otherwise. Generated files and files most changes edit (the vocabulary, the manual test page, the changelog's Unreleased section) are the usual collisions.
- **Risky learning first.** When a task's result could invalidate later tasks, make them depend on it. When no ordinary task can answer the question, plan a spike: a task whose acceptance test is a recorded verdict, with no production code.
- **Task size.** One task fits one session and one reviewable pull request.

## Agents

The `agent` key in a task file holds the agent that runs every sprint session on that task. The sprint controller alternates the agents over the tasks with no `agent` key.

- **`/simplify`:** A task that runs `/simplify` names it in its task file and holds `agent: claude`, because `/simplify` ships with Claude Code alone. The sprint plan check enforces this rule.
- **The refactor skill:** It runs on any agent. Write the agent the person asks for, or leave the key out so the tasks alternate.
- **Any other task:** Leave the key out unless the person asks for an agent.

The person can ask for an agent for the whole sprint, for one kind of task, or for one task. `sprint.md` states each agent the task files hold, with its reason. Never choose a task's id to steer the alternation; write the key.

## Delivery

1. Write the folder at `docs/sprint-plans/<slug>/`.
2. Commit, then run `node scripts/sprint-plan.js --range origin/main HEAD` and fix every error it prints.
3. Push the branch `plan/<slug>` and open a pull request to `main`, as "GitHub access model" in `AGENTS.md` describes.

The person approves the plan by merging the pull request. The sprint controller then opens the sprint dashboard, an issue that shows each task's state on the dependency graph.
