---
id: replan-race
branch_prefix: fix
depends_on: [sign-in-halt]
plan_version: 1
---

## Goal

A sprint controller pass that runs after a replan pull request merges and before GitHub closes the plan-change issues it answers starts no second replan. `sprint.md` holds the design under "Replan race".

## Acceptance tests

- `node scripts/sprint-controller-test.js` passes, with a case whose state holds an open plan-change issue, no open replan pull request, and a merged replan pull request whose branch is the replan branch for the next plan version: the pass dispatches no replan.
- In the same suite, a case with an open plan-change issue and no merged replan pull request for the next plan version still dispatches a replan.
