---
plan_version: 3
---

# Sprint: a refactor pass over ten extension files

## Intent

The product manager asked on 2026-12-07 for a `full`-mode pass of the refactor skill (`.agent/skills/refactor/SKILL.md`) over ten extension files, one task per file, each task starting after the one before it merges. Once this sprint ends, each file below has had the pass, and every Group A cleanup the pass made has merged:

1. `chrome-extension/sidebar.js`
2. `chrome-extension/lib/dr-capture/state.js`
3. `chrome-extension/lib/dr-log/index.js`
4. `chrome-extension/constants.js` (the pass found no Group A cleanup; the replan at plan version 2 dropped its task)
5. `chrome-extension/background.js`
6. `chrome-extension/content.js`
7. `chrome-extension/app/bus.js` (the pass found no Group A cleanup; the replan at plan version 3 dropped its task)
8. `chrome-extension/lib/dr-table/detect.js`
9. `chrome-extension/lib/dr-number/numbers-in-text.js`
10. `chrome-extension/table-pillbox-view.js`

## Out of this sprint

- Every Group B finding. The pass discards each one: no chat line, no issue, no plan-change issue, and no text in the pull request. A later pass can find it again.
- Every file outside the list, except the edits a Group A cleanup in a listed file makes to other files under the refactor skill's own rules.

## Decisions

The product manager's choices on 2026-12-07:

- **One task per file, in the order above, each depending on the one before it.** A task starts only after the previous task's pull request merges, so each pass reads the code the previous pass left.
- **Group B findings are discarded,** as "Out of this sprint" states.

These follow from rules already on `main` and need no new decision:

- **Each task's pull request merges once its checks pass,** as every sprint task does under "Merge train" in `AGENTS.md`. The refactor skill's Categorize rules limit each change to one that changes nothing visible.
- **A defect on `main` that a review or the check finds still becomes a follow-up issue,** under section 3 of the refactor skill and bucket 3 of "Review findings" in `AGENTS.md`. It is not a Group B finding.

## How a task runs the refactor skill

A sprint session in `run` mode runs the refactor skill's Orchestrator agent section in `full` mode, on the one file its task names, with these changes. The sprint session skill holds no GitHub credential and no reader of its chat, so every step that pushes, opens a pull request, or replies in chat changes:

- **Step 1:** Note the start time. Work on the task branch the workflow checked out; create no `refactor/` branch.
- **Steps 2 to 4:** As written, for the one file. The review subagent and the check subagent are the independent reviewer pass that `run` mode requires.
- **Step 5:** No chat reply. Each judgement call the action subagent wrote goes into `pull-request.md`, one line each, under `## Judgement calls`, because the person reads the pull request and not the chat. The Group B lines and counts go nowhere.
- **Step 6:** As written: delete the findings files.
- **Step 7:** No push. Write `pull-request.md` as the sprint session skill states, with the cost report under `## Cost` in a `text` code block.
- **Steps 8 and 9:** None.
- **A defect on `main`:** one `follow-up-<n>.md` per issue, as the sprint session skill states, in place of filing the issue.
- **No Group A cleanup:** When the pass finds no Group A cleanup in the file, or reverts every one, the session makes no commit and writes `plan-change.md` stating that the file needed no cleanup. A replan then marks the task done or drops it from the chain, so the next task can start. A session with neither a commit nor a file counts as a failed attempt, which the sprint controller would run again on the same unchanged file.

## Acceptance tests for every task

Each task file points here. Each one holds for the task's branch head, and the check scripts hold at each commit:

- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- Each commit message on the branch starts with `refactor:`, or `docs:` for a documentation-only fix under bucket 1 of "Review findings" in `AGENTS.md`.
- No file under `docs/private/` is committed, and no findings file of the run is left in `docs/private/` when the session ends.
- `pull-request.md` holds `## Tested`, `## Manual tests`, `## Cost`, and the line `Review: approved`, and no Group B finding.

## Design

### The skill's batch, cut to one file

The refactor skill takes up to 10 files in one run, so one run could cover this whole list. Rejected: a sprint session stops at 80 turns and 60 minutes (the sprint session workflow), and one pull request over ten files is harder to review and to revert than ten. One file per task also keeps each review round and each cost report about one file.

### A chain, not parallel tasks

The sprint controller starts up to 4 independent tasks at once. Cleanups in different files still edit the same living documents (the vocabulary, the design document) and the generated libraries, so parallel tasks would conflict. The chain the product manager asked for removes those conflicts, so no task needs an area.

## Simplicity

1. **Size.** The plan adds no production code; it adds this sprint folder. Each task's size is unknown before its find subagent runs. A Group A cleanup changes nothing visible, and the skill's Technical Debt section removes code, so each task is expected to shrink the code or leave its size unchanged; a clearer name or a moved reason can add a line. Each task's pull request shows its own counts.
2. **Duplicates.** The plan itself passes through no code. Finding duplicated code is the find subagent's job; a Group A merge across files happens inside the task of the file where the pass found it.
3. **Removals.** The cost report could come out of each task without losing a requirement; it stays because the refactor skill requires it in each pull request. The check subagent reads one file's branch, which the review subagent mostly covers; it stays because a review fix outside the diff can disagree with text in another changed file. The chain could come out; it stays because the product manager asked for it and it removes conflicts (Design).
4. **Orphans.** None from the plan. The Technical Debt section removes each function with no caller that a pass finds.
5. **Bounds.** 10 tasks. Each review runs at most 3 rounds (section 3 of the refactor skill); at the cap the session reverts each cleanup that still has a defect. Each session runs at most 80 turns and 60 minutes (the sprint session workflow). The sprint controller allows 3 attempts and 3 sessions per task, and 3 replans per sprint (`scripts/sprint-controller.js`); at a cap it opens a plan-change or halt issue. A task that finds no Group A cleanup costs one replan, so more than 3 such files in this list would reach the replan cap and halt the sprint.
6. **Current behavior.** The plan describes no defect. Measured on `main` at 3e926f0: every listed file exists, from 113 lines (`constants.js`) to 936 lines (`content.js`), 4,132 lines in all. Two files feed the generated libraries (`scripts/build-sheets.js`): `constants.js` is the settings contract in the plugin library, and `numbers-in-text.js` is a shared library file in the Sheets library and the plugin library.

## Dependency graph

```mermaid
flowchart TD
  t_background["background"]
  t_capture_state["capture-state"]
  t_content["content"]
  t_detect["detect"]
  t_log_index["log-index"]
  t_numbers_in_text["numbers-in-text"]
  t_sidebar["sidebar"]
  t_table_pillbox_view["table-pillbox-view"]
  t_log_index --> t_background
  t_sidebar --> t_capture_state
  t_background --> t_content
  t_content --> t_detect
  t_capture_state --> t_log_index
  t_detect --> t_numbers_in_text
  t_numbers_in_text --> t_table_pillbox_view
```
