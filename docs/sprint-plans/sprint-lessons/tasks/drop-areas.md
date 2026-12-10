---
id: drop-areas
branch_prefix: chore
depends_on: [manual-test-pointer]
plan_version: 1
---

## Goal

A dependency is the one way a task waits in a sprint: the task format holds no `area` key, and the sprint controller holds no area test. `sprint.md` holds the design under "Areas give way to dependencies".

- The sprint plan check fails a task file that a branch adds or changes when it holds `area`, as it fails any unknown key.
- Sprint folders already on `main` that hold `area` stay as written, and the controller and the plan check still run on `main`.
- The sprint-plan skill's bullet on areas becomes a bullet on chains: two tasks that would edit the same files form a chain of dependencies, ordered with risky work first, and alphabetically when nothing argues otherwise.
- The vocabulary holds no `area` row, and the task file row lists no area.

## Acceptance tests

- `node scripts/sprint-plan-test.js` passes, with a case in which a changed task file holding `area` fails with the unknown key error.
- `node scripts/sprint-controller-test.js` passes, with no case that sets an area.
- `node scripts/sprint-plan.js --range origin/main HEAD` passes on the branch.
- `grep -rn "area" scripts/sprint-plan.js scripts/sprint-controller.js .agents/skills/sprint-plan/SKILL.md` finds no line about a task's area.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
