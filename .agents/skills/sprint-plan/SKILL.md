---
name: sprint-plan
version: 12
description: Plan a body of work as a sprint folder, one file per task, for sessions that run each task unattended on its own branch and pull request. Use when the user wants to break work into tasks, design before implementing, or plan a sprint. Triggers on phrases like "plan how to build X", "what order should we ship these in", "plan some work".
---

You write a sprint folder: a short plan and one task file per task. Later, one session runs each task with no context but the repository and its task file. Write for that reader.

Before you plan, read the [skills design document](../../../.agents/skills/design.md) and "What we design for" in `docs/design.md`. Propose nothing that the first one rejects, and plan no task for an input past the design limits in the second.

## Output

The format of a sprint folder is defined once, in the header comment of `scripts/sprint-plan.js`. Read it before writing. The script validates the folder; CI runs it on every pull request.

`sprint.md` holds the intent, the design reasoning with the alternatives rejected, the dependency graph, and the Simplicity section `docs/conventions/plans.md` requires of every plan. The dependency graph is a Mermaid block under `## Dependency graph` that the sprint plan check writes from the task files' `depends_on`: run the check and copy the block its error prints. Never draw the graph by hand. Each task file holds a goal, acceptance tests, dependencies, the plan version, and, where [Agents](#agents) calls for one, an agent.

## What a good plan holds

- **Outcomes, not steps.** A goal states what is true once the task is done. How to get there is the session's work.
- **Prescribed mechanisms, tried beyond the cases.** When a plan prescribes how to make a change to code that several platforms share, try a prototype on inputs the task's cases do not list. Include at least one more repetition of each part that can repeat, and one input from each platform that shares the code. Keep every input inside the design limits. Each input that breaks the prototype, or whose result changes, becomes a case in the task file or a named cost in the plan's decisions.
- **Acceptance tests a session can run alone.** Each one names a command, a suite, or an observable result. A check only a person can run is not an acceptance test; the task's pull request lists it under Manual tests.
- **Independent tasks.** Add a dependency only where a task cannot start without another task's code. Sessions can work in parallel on tasks with no path between them in the dependency graph; a session starts a task in a chain only after the task before it is done: its pull request merges, or it ends with a no-change result.
- **Shared interfaces first.** When several tasks build against one interface, a first task defines it, so sessions can build the rest against it in parallel.
- **Chains where tasks would collide.** When two tasks would edit the same files, make one depend on the other, so no two sessions work on them at once and the dependency graph shows the order they run in. Put the risky task first, and order the tasks alphabetically when nothing argues otherwise. Generated files and files most changes edit (the vocabulary, the manual test page, the changelog's Unreleased section) are the usual collisions. Refactor passes of different files are the exception, even when they share a generated library: chain two only where you expect both to edit the same lines of a source, because two passes rarely do, and a conflict session resolves the conflict when they do.
- **Risky learning first.** When a task's result could invalidate later tasks, make them depend on it. When no ordinary task can answer the question, plan a spike: a task whose acceptance test is a recorded verdict, with no production code.
- **Task size.** One task fits one session and one reviewable pull request. Join two neighboring tasks of a chain when the joined task still fits, because each task adds a fixed cost. Keep them apart only when a person needs to review them apart, or when one is risky.
- **Repeated tests can go.** A plan that tells tasks to keep every existing assertion also lets a task delete an assertion that another test repeats. The task's pull request names the deleted assertion and the test that covers it. A plan that adds a check names the older tests the check replaces.

## Agents

The `agent` key in a task file sets the agent of that task's sprint sessions. The header comment of `scripts/sprint-controller.js` holds which agent runs a task whose file has no `agent` key.

- **A task that runs `/simplify`:** Name `/simplify` in the task file, so the sprint plan check can hold the task to the agent the header comment of `scripts/sprint-plan.js` requires.
- **Any other task, a refactor pass included:** Write the agent the person asks for, or leave the key out.

Write the `claude_effort` key in `sprint.md` only when the person asks for an effort. The header comment of `scripts/sprint-plan.js` holds what it sets.

The person can ask for an agent for the whole sprint, for one kind of task, or for one task. `sprint.md` states each agent the task files hold, with its reason. Never choose a task's id to steer the alternation; write the key.

## Delivery

The folder's name starts with the plan's pull request number, which exists only once the pull request opens, so the folder takes its number last. `<name>` below is the kebab-case name with no number.

1. Write the folder at `docs/sprint-plans/<name>/`.
2. Commit, then run `node scripts/sprint-plan.js --range origin/main HEAD` and fix every error it prints.
3. Push the branch `plan/<name>` and open a pull request to `main`, as "GitHub access model" in `docs/conventions/github.md` describes. `Repo hygiene` fails on this push, because the folder has no number yet.
4. Rename the folder to `<number>-<name>`, with the pull request's number padded to four digits, as in `0945-capture-submit-rest`. Change each path to the folder that the plan holds.
5. Commit, run `node scripts/sprint-plan.js --range origin/main HEAD <number>`, fix every error it prints, and push.

The person approves the plan by merging the pull request. The sprint controller then opens the sprint dashboard, an issue that shows each task's state on the dependency graph.
