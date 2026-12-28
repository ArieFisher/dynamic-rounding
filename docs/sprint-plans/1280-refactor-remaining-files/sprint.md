---
plan_version: 1
---

# Sprint: refactor the remaining product files

## Intent

The product manager asked on 2026-12-28 for a third sprint that refactors ten files. The first two, [1242](https://github.com/ArieFisher/dynamic-rounding/pull/1242) and [1259](https://github.com/ArieFisher/dynamic-rounding/pull/1259), covered the twenty product files with the most lines added since their last pass.

Once this sprint ends, each file below has had a `full`-mode pass of the refactor skill, and every Group A cleanup the pass made and kept has merged. Nothing a user can see changes.

| Task | File | Lines | Lines added since its last pass | Last pass | Mode of that pass |
| --- | --- | ---: | ---: | --- | --- |
| `pandas-module` | `python/dynamic_rounding/pandas.py` | 265 | 13 | [862](https://github.com/ArieFisher/dynamic-rounding/pull/862) | `vocab-comments` |
| `placement-step` | `chrome-extension/lib/dr-simplify/placement.js` | 74 | 9 | [860](https://github.com/ArieFisher/dynamic-rounding/pull/860) | `vocab-comments` |
| `rounding` | `chrome-extension/core/rounding.js` | 101 | 7 | [856](https://github.com/ArieFisher/dynamic-rounding/pull/856) | `vocab-comments` |
| `hooks-module` | `claude-code-plugin/hooks/register.js` | 41 | 3 | [862](https://github.com/ArieFisher/dynamic-rounding/pull/862) | `vocab-comments` |
| `sheets-entry` | `js/src/entry.js` | 142 | 2 | [865](https://github.com/ArieFisher/dynamic-rounding/pull/865) | `vocab-comments` |
| `toast-view` | `chrome-extension/toast-view.js` | 85 | 2 | [865](https://github.com/ArieFisher/dynamic-rounding/pull/865) | `vocab-comments` |
| `table-package-object` | `chrome-extension/lib/dr-table/index.js` | 39 | 1 | [860](https://github.com/ArieFisher/dynamic-rounding/pull/860) | `vocab-comments` |
| `settings` | `chrome-extension/core/settings.js` | 90 | 0 | [856](https://github.com/ArieFisher/dynamic-rounding/pull/856) | `vocab-comments` |
| `table-step` | `chrome-extension/core/table.js` | 150 | 12 | [1160](https://github.com/ArieFisher/dynamic-rounding/pull/1160) | `full` |
| `numbers-in-text` | `chrome-extension/core/numbers-in-text.js` | 343 | 8 | [1162](https://github.com/ArieFisher/dynamic-rounding/pull/1162) | `full` |

The added lines come from `git diff --numstat` between each last pass and `main` at c1bbabe. A last pass is a refactor pull request that covered the whole file, in either mode of the skill.

## Out of this sprint

- **Every Group B finding.** The pass discards each one: no issue, no plan-change issue, and no text in the pull request. A later pass can find it again.
- **Every file outside the table,** except the edits a Group A cleanup in a listed file makes to other files under the refactor skill's own rules.
- **Every protected path,** which the publish step of `.github/workflows/sprint-session.yml` lists. A sprint session cannot publish a change to one.
- **`js/src/header.js`,** whose last pass was also `vocab-comments`. It holds the license text alone.

## Decisions

The product manager's choice on 2026-12-28:

- **The product files whose last pass covered only vocabulary and comments.** A `full` pass also looks for repeated code, needless conditions, and code in the wrong layer. Rejected: the rule of the last two sprints, because no remaining product file has gained more than 13 lines since its last pass; and the ten largest test files.

Recommended, and approved by merging this plan:

- **`table-step` and `numbers-in-text` fill the last two places.** Eight files fit the choice above. These two have gained the most lines among the files whose last pass was `full`.
- **Claude Code runs every task,** as in sprints 1242 and 1259. Every task file holds `agent: claude`. Estimate: 45 to 55 minutes and at most $48, from about $4.80 for each refactor session in sprint 1157. Rejected: opencode, where a refactor session took 20 to 63 minutes in that sprint.
- **Five tasks run side by side, and five form one chain,** by the rule of sprint 1259. "Design" holds the reason.
- **One task per file, Group B findings discarded, and the cleanup review in every task,** as in both earlier sprints.

## How a task runs the refactor skill

Follow the section of the same name in `docs/sprint-plans/1242-refactor-changed-files/sprint.md`, on the one file the task names, with the changes the section of the same name in `docs/sprint-plans/1259-refactor-next-files/sprint.md` lists. Where that text names a list of known open issues or a table of files, use the ones in this plan.

## Known open issues

A sprint session cannot search the open issues. These already hold known limits of the listed files. Leave each limit as it is, and open no second issue for it:

- [1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193): numbers on separate lines of one quoted CSV or TSV field stay as written.
- [1212](https://github.com/ArieFisher/dynamic-rounding/issues/1212): the text table step could work out a cell's text piece facts.
- [1267](https://github.com/ArieFisher/dynamic-rounding/issues/1267): numbers at the limits of a float raise an error in Python and lose their value in Google Sheets.

One defect in a listed file has no open issue. In `python/dynamic_rounding/pandas.py`, a Series that holds the text "inf" or "nan" makes the whole call raise an error. [224](https://github.com/ArieFisher/dynamic-rounding/issues/224) reported it and was closed as outdated, but it still happens on `main` at c1bbabe. The `pandas-module` task leaves the behavior as it is and writes one `follow-up-<n>.md` that links 224. When the task ends with a no-change result, which allows no such file, `no-change.md` states the defect instead.

## Acceptance tests for every task

Each task file points here. The items are those under "Acceptance tests for every task" in `docs/sprint-plans/1242-refactor-changed-files/sprint.md`. The `pandas-module`, `hooks-module`, and `sheets-entry` task files each add one.

## Design

### Five side by side, and one chain

`table-step`, `numbers-in-text`, `rounding`, `sheets-entry`, and `settings` form the chain, most added lines first. The Sheets build joins all five files into the Sheets library, and all but `sheets-entry` into the plugin library, so each pass can rewrite a generated file. The five files also call each other's functions, so one pass can rename a function another file calls.

The other five tasks feed no generated library and have no dependency. A shared vocabulary or test file adds none: in sprint 1259, eight sessions ran at once and no pull request needed a conflict session. When two tasks do conflict, one short conflict session resolves the conflict. The sprint-plan skill still says to chain tasks that edit the same files; [1257](https://github.com/ArieFisher/dynamic-rounding/issues/1257) holds that change.

Rejected: all ten side by side, which would save about 20 minutes (estimate) but risk conflicts inside generated files.

### How many sessions run at once

Six tasks have no unfinished dependency at the start. The sprint controller starts up to 4 sessions in one pass (`CAPS.perPass` in `scripts/sprint-controller.js`), and a later pass can start the rest while those run.

## Simplicity

1. **Altitude.** The plan fixes no defect. Each pass reads a whole file, so it can find problems that a review of one pull request's change cannot see.
2. **Size.** The plan adds this sprint folder and no product code. Each task's size is unknown until its find subagent runs, and its pull request shows the line counts.
3. **Reuse and duplicates.** The plan uses the refactor skill, the cleanup review, and the sprint workflows as they stand. It points to the two earlier sprints for the sprint form of a refactor pass and for the acceptance tests, so it adds no copy. [1170](https://github.com/ArieFisher/dynamic-rounding/issues/1170) asks for that text in the skill, a protected path that a person changes.
4. **Removals.** `hooks-module` and `table-package-object` hold about 40 lines each and could come out. They stay because the product manager chose them, and a file with no cleanup ends with a no-change result at the cost of one short session.
5. **Orphans.** None from the plan. A pass removes each function it finds with no caller, when the removal is Group A.
6. **Efficiency and bounds.** 10 tasks, with a longest path of five. Each pass runs one find subagent, one cleanup review of five subagents, and at most two review rounds; after the second round, the session reverts each cleanup that still has a defect. A task gets 2 tries at one plan version, and the sprint gets 3 replans (`CAPS` in `scripts/sprint-controller.js`).
7. **Vocabulary.** The plan uses "cleanup review", "hooks module", "no-change result", "package object", "placement step", and "table step" as the vocabulary defines them. It adds no concept.
8. **Current behavior.** The one defect the plan names reproduces on `main` at c1bbabe: a Series of "inf" and "1234" raises `OverflowError`, and one of "nan" and "1234" raises `ValueError`. On the same commit, every listed file exists with the line count above, and every command in the first shared acceptance test passes, as do `pytest python` and `claude plugin validate --strict claude-code-plugin`.

## Dependency graph

```mermaid
flowchart TD
  t_hooks_module["hooks-module"]
  t_numbers_in_text["numbers-in-text"]
  t_pandas_module["pandas-module"]
  t_placement_step["placement-step"]
  t_rounding["rounding"]
  t_settings["settings"]
  t_sheets_entry["sheets-entry"]
  t_table_package_object["table-package-object"]
  t_table_step["table-step"]
  t_toast_view["toast-view"]
  t_table_step --> t_numbers_in_text
  t_numbers_in_text --> t_rounding
  t_sheets_entry --> t_settings
  t_rounding --> t_sheets_entry
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 10 of 10 tasks done
> - 45m elapsed
> - 10 tries · 1h 5m agent time

```mermaid
flowchart TD
  t_hooks_module["hooks-module<br/>no change"]
  t_numbers_in_text["numbers-in-text<br/>merged · #1290"]
  t_pandas_module["pandas-module<br/>merged · #1288"]
  t_placement_step["placement-step<br/>merged · #1284"]
  t_rounding["rounding<br/>merged · #1292"]
  t_settings["settings<br/>merged · #1295"]
  t_sheets_entry["sheets-entry<br/>merged · #1294"]
  t_table_package_object["table-package-object<br/>merged · #1282"]
  t_table_step["table-step<br/>merged · #1283"]
  t_toast_view["toast-view<br/>merged · #1285"]
  t_table_step --> t_numbers_in_text
  t_numbers_in_text --> t_rounding
  t_sheets_entry --> t_settings
  t_rounding --> t_sheets_entry
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_hooks_module,t_numbers_in_text,t_pandas_module,t_placement_step,t_rounding,t_settings,t_sheets_entry,t_table_package_object,t_table_step,t_toast_view done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [hooks-module](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/hooks-module.md) | no change | 1 | 2m | Claude Code |
| [pandas-module](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/pandas-module.md) | merged · #1288 | 1 | 9m | Claude Code |
| [placement-step](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/placement-step.md) | merged · #1284 | 1 | 6m | Claude Code |
| [table-package-object](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/table-package-object.md) | merged · #1282 | 1 | 5m | Claude Code |
| [table-step](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/table-step.md) | merged · #1283 | 1 | 5m | Claude Code |
| [toast-view](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/toast-view.md) | merged · #1285 | 1 | 6m | Claude Code |
| [numbers-in-text](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/numbers-in-text.md) | merged · #1290 | 1 | 7m | Claude Code |
| [rounding](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/rounding.md) | merged · #1292 | 1 | 6m | Claude Code |
| [sheets-entry](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/sheets-entry.md) | merged · #1294 | 1 | 10m | Claude Code |
| [settings](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1280-refactor-remaining-files/tasks/settings.md) | merged · #1295 | 1 | 5m | Claude Code |
| **Total** | 10 done | 10 | 1h 5m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

## Session lines

- [run hooks-module v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52358394674), published: Sprint session in run mode: 10 turns, 1m, on `claude-opus-5-6` at medium effort.
- [run pandas-module v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52358397630), published: Sprint session in run mode: 22 turns, 8m, on `claude-opus-5-6` at medium effort.
- [run placement-step v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52358400857), published: Sprint session in run mode: 32 turns, 4m, on `claude-opus-5-6` at medium effort.
- [run table-package-object v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52358404039), published: Sprint session in run mode: 32 turns, 4m, on `claude-opus-5-6` at medium effort.
- [run table-step v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52358525616), published: Sprint session in run mode: 30 turns, 3m, on `claude-opus-5-6` at medium effort.
- [run toast-view v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52358529695), published: Sprint session in run mode: 36 turns, 4m, on `claude-opus-5-6` at medium effort.
- [run numbers-in-text v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52359936905), published: Sprint session in run mode: 35 turns, 6m, on `claude-opus-5-6` at medium effort.
- [run rounding v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52361638390), published: Sprint session in run mode: 40 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run sheets-entry v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52363038097), published: Sprint session in run mode: 26 turns, 8m, on `claude-opus-5-6` at medium effort.
- [run settings v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52365098475), published: Sprint session in run mode: 28 turns, 3m, on `claude-opus-5-6` at medium effort.

## Improvements

Read from the sprint dashboard, the run records, each session's output folder, the commits on `main`, and the sprint controller's code. Every task ended on its first try, with no retry, conflict session, replan, or halt, so no improvement would have saved a try or a halt. The first two would have shortened the sprint, and the last two would have closed gaps in what a session can check.

1. **Run refactor passes side by side even when they rewrite the same generated library.** The plan put five tasks in one chain, mainly because each can rewrite the Sheets library or the plugin library. The merged changes do not bear that reason out.
   - **Time:** The chain ran from 18:30:04 to 19:14:00 UTC, nearly all of the 45 minutes elapsed. Its five sessions hold about 35 minutes, and the waits between them about 8. The other five tasks had all ended by 18:43:11 (computed from the run records and the commits).
   - **Conflicts:** Each pair of the five changes merges with no conflict, generated libraries included. All five merged together match a fresh Sheets build, and the four JavaScript suites pass on them (checked by replaying the commits with git on bf925341, the commit the sprint started from).
   - **The one conflict:** `settings` and `pandas-module` both changed the Python package's core module. The plan had no dependency between them. They met no conflict only because `settings` started 24 minutes after the `pandas-module` change merged. One conflict session would cover that case.
   - **Estimate:** With all ten tasks side by side, the sprint would have taken about 25 minutes, for about the same agent time. The last of nine merges, one about every 100 seconds, would then set the length.
   - **Limit of the check:** The five sessions ran in order, so each one saw the cleanups before it. Sessions that run side by side could overlap more.

   The change: [#1257](https://github.com/ArieFisher/dynamic-rounding/issues/1257) already asks the sprint-plan skill to run refactor passes side by side, but it keeps a dependency for passes that rewrite the same generated library. Drop that exception, and keep a dependency only where two passes are expected to edit the same lines of a source.
2. **Start the task that the most unfinished tasks wait on first.** Six tasks were ready at the start, and a controller pass starts at most four. The pass took them in alphabetical order, so `table-step`, which four tasks waited on, started in the second pass.
   - **The wait:** The first four sessions started from 18:29:19 to 18:29:22 UTC, and `table-step` at 18:30:04, about 42 seconds later. None of the first four had a task waiting on it.
   - **The merge turn:** The `table-package-object` pull request was ready about 17 seconds before the `table-step` one, so it merged first, and `table-step` merged 87 seconds after it.
   - **Estimate:** Started in the first pass, `table-step` would have been ready first and merged about 2 minutes sooner, and the whole chain with it.

   The change: a pass sorts its ready tasks by the count of unfinished tasks that wait on each. The sprint controller already computes that count to order the merges, since [#1278](https://github.com/ArieFisher/dynamic-rounding/pull/1278).
3. **Give every session the Python test tools.** The runner holds no pytest. The `settings` session changed the Python package and could not run its suite, so it called the package directly and left the suite to the pull request's checks ([#1295](https://github.com/ArieFisher/dynamic-rounding/pull/1295)). The checks passed. A failure there would have cost a retry session. Only the `pandas-module` task file told its session to install the tools, because the plan expected no other task to change Python.
4. **Give a run session the open follow-up issues.** [#1199](https://github.com/ArieFisher/dynamic-rounding/issues/1199) already holds this change. Three of the four sessions that wrote a follow-up issue state that they could not search the open issues for a match: `numbers-in-text`, `rounding`, and `sheets-entry`. None of the sprint's five new issues repeats another open follow-up issue, so the gap cost nothing this time. The plan listed three known issues by hand to cover it.
