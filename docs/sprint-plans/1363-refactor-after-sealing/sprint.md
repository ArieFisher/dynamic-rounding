---
plan_version: 1
claude_effort: medium
---

# Sprint: refactor ten files after sealing

## Intent

The product manager asked on 2026-12-29 for a sprint that refactors ten files on Opus at medium effort. Since the last refactor sprint, [1280](https://github.com/ArieFisher/dynamic-rounding/pull/1280), sprint 1305-silent-wrong-numbers added number rules and sprint 1327-sealed-files sealed the scripts the extension loads and the Sheets entry source. No pass has read a whole file since.

Once this sprint ends, each file below has had a `full`-mode pass of the refactor skill, and every Group A cleanup the pass made and kept has merged. Nothing a user can see changes.

| Task | File | Lines | Lines added since its last pass | Last pass |
| --- | --- | ---: | ---: | --- |
| `content` | `chrome-extension/content.js` | 1,097 | 110 | [1250](https://github.com/ArieFisher/dynamic-rounding/pull/1250) |
| `numbers-in-text` | `chrome-extension/core/numbers-in-text.js` | 413 | 108 | [1290](https://github.com/ArieFisher/dynamic-rounding/pull/1290) |
| `markdown-adapter` | `claude-code-plugin/hooks/markdown-adapter.js` | 363 | 77 | [1245](https://github.com/ArieFisher/dynamic-rounding/pull/1245) |
| `python-package` | `python/dynamic_rounding/__init__.py` | 289 | 71 | [1268](https://github.com/ArieFisher/dynamic-rounding/pull/1268) |
| `sheets-entry` | `js/src/entry.js` | 158 | 69 | [1294](https://github.com/ArieFisher/dynamic-rounding/pull/1294) |
| `table-detection` | `chrome-extension/lib/dr-table/detect.js` | 748 | 54 | [1248](https://github.com/ArieFisher/dynamic-rounding/pull/1248) |
| `redaction` | `chrome-extension/lib/dr-capture/redact.js` | 489 | 52 | [1270](https://github.com/ArieFisher/dynamic-rounding/pull/1270) |
| `table-pillbox-view` | `chrome-extension/table-pillbox-view.js` | 592 | 47 | [1252](https://github.com/ArieFisher/dynamic-rounding/pull/1252) |
| `ladder` | `chrome-extension/core/ladder.js` | 248 | 39 | [1153](https://github.com/ArieFisher/dynamic-rounding/pull/1153) |
| `number-reader` | `chrome-extension/core/reader.js` | 207 | 34 | [1164](https://github.com/ArieFisher/dynamic-rounding/pull/1164) |

The added lines come from `git diff -w --numstat` between each last pass and `main` at 944b6a3. The count ignores white space, because sealing a file indented nearly every line in it. A last pass is a refactor pull request that covered the whole file. Each one here ran in `full` mode.

## Out of this sprint

- **Every Group B finding.** The pass discards each one: no issue, no plan-change issue, and no text in the pull request. A later pass can find it again.
- **Every file outside the table,** except the edits a Group A cleanup in a listed file makes to other files under the refactor skill's own rules.
- **Every protected path,** which the publish step of `.github/workflows/sprint-session.yml` lists. A sprint session cannot publish a change to one.

## Decisions

The product manager's choice on 2026-12-29:

- **Claude Code runs every task, on Opus at medium effort.** Every task file holds `agent: claude`, and the `claude_effort` key holds the effort.

Recommended, and approved by merging this plan:

- **The ten product files with the most lines added since their last pass,** the rule of sprints 1242 and 1259. The next file, `chrome-extension/lib/dr-table/adapters.js`, has 32. Rejected: the ten largest test files, and the repository scripts, many of which are protected paths.
- **All ten tasks run side by side.** "Design" holds the reason. Estimate: 25 to 35 minutes and at most $48, from 35 minutes in sprint 1259, where eight sessions ran at once, and about $4.80 for each refactor session in sprint 1157. Rejected: one chain, which took sprint 1242 1 hour 28 minutes.
- **A task can delete a test that another test repeats.** The refactor skill allows no such edit, so without this choice a pass would leave a repeated test in place.
- **One task per file, Group B findings discarded, and the cleanup review in every task,** as in the three earlier refactor sprints.

## How a task runs the refactor skill

Follow the section of the same name in `docs/sprint-plans/1242-refactor-changed-files/sprint.md`, on the one file the task names, with these changes:

- **The review subagent and another task's file:** As the items of those names in the section of the same name in `docs/sprint-plans/1259-refactor-next-files/sprint.md` say. "The table" there means the table in this plan.
- **Known open issues:** This plan holds no list. `follow-up-issues.json` in the output folder holds the open follow-up issues. Leave each limit one of them states as it is.
- **Repeated tests:** Deleting an assertion is a Group A cleanup when another test repeats it and the same fault makes both fail. `pull-request.md` names the deleted assertion and the test that covers it. Give this rule to the review subagent with Categorize.

## Acceptance tests for every task

Each task file points here. The items are those under "Acceptance tests for every task" in `docs/sprint-plans/1242-refactor-changed-files/sprint.md`. The `markdown-adapter`, `python-package`, and `sheets-entry` task files each add one.

## Design

### Side by side, with no chain

No task needs another task's code. Earlier plans chained the passes whose files feed one generated library, for two reasons. Neither one holds now:

- **One change silently breaks another.** [1326](https://github.com/ArieFisher/dynamic-rounding/issues/1326) asked for a chain because one file's function could replace another file's function of the same name. Each file is now sealed, and the seal check fails on a repeated name and on a read of a name that no longer exists. The sprint controller brings a pull request up to date with `main` before it merges, so the suites run on the combined code.
- **Two changes conflict in a generated file.** Four tasks feed the Sheets library: `ladder`, `number-reader`, `numbers-in-text`, and `sheets-entry`. The first three also feed the plugin library. When two tasks conflict, a conflict session merges the sources, and the build writes the generated files again. The log of sprint 1280 replayed its five chained changes in pairs and found no conflict.

The plan rests on no prediction of which lines a task will edit. A wrong guess costs one conflict or retry session, and the checks stop it before the merge.

### How many sessions run at once

The sprint controller starts up to 4 sessions in one pass (`CAPS.perPass` in `scripts/sprint-controller.js`), and a later pass starts more while those run, so all ten can run at once. If they reach Claude's 5-hour usage limit, the sprint halts, and the sprint controller ends that usage-limit halt after the limit resets.

## Simplicity

1. **Altitude.** The plan fixes no defect. Each pass reads a whole file, so it can find problems that a review of one pull request's change cannot see.
2. **Size.** The plan adds this sprint folder and no product code. Each task's size is unknown until its find subagent runs, and its pull request shows the line counts.
3. **Reuse and duplicates.** The plan uses the refactor skill, the cleanup review, and the sprint workflows as they stand. It points to earlier sprints for the sprint form of a refactor pass and for the acceptance tests, so it adds no copy. [1170](https://github.com/ArieFisher/dynamic-rounding/issues/1170) asks for that text in the skill, a protected path that a person changes.
4. **Removals.** The list of known open issues that earlier plans held is gone, because each session now receives the open follow-up issues. The `claude_effort` key repeats today's agent table and could come out. It stays because the product manager named the effort, and a later change to the table would otherwise change this sprint.
5. **Orphans.** None from the plan. A pass removes each function it finds with no caller, when the removal is Group A.
6. **Efficiency and bounds.** 10 tasks, with no dependency. Each pass runs one find subagent, one cleanup review of five subagents, and at most two review rounds; after the second round, the session reverts each cleanup that still has a defect. A task gets 2 tries at one plan version, and the sprint gets 3 replans (`CAPS` in `scripts/sprint-controller.js`).
7. **Vocabulary.** The plan uses "cleanup review", "no-change result", "package object", "seal check", and "sealed file" as the vocabulary defines them. It adds no concept.
8. **Current behavior.** The plan claims no defect. On `main` at 944b6a3, every listed file exists with the line count above, and every command in the first shared acceptance test passes, as do `pytest python` and `claude plugin validate --strict claude-code-plugin`.

## Dependency graph

```mermaid
flowchart TD
  t_content["content"]
  t_ladder["ladder"]
  t_markdown_adapter["markdown-adapter"]
  t_number_reader["number-reader"]
  t_numbers_in_text["numbers-in-text"]
  t_python_package["python-package"]
  t_redaction["redaction"]
  t_sheets_entry["sheets-entry"]
  t_table_detection["table-detection"]
  t_table_pillbox_view["table-pillbox-view"]
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 10 of 10 tasks done
> - 26m elapsed
> - 12 tries · 1h 51m agent time

```mermaid
flowchart TD
  t_content["content<br/>merged · #1370"]
  t_ladder["ladder<br/>merged · #1374"]
  t_markdown_adapter["markdown-adapter<br/>merged · #1376"]
  t_number_reader["number-reader<br/>merged · #1365"]
  t_numbers_in_text["numbers-in-text<br/>merged · #1369"]
  t_python_package["python-package<br/>merged · #1372"]
  t_redaction["redaction<br/>merged · #1373"]
  t_sheets_entry["sheets-entry<br/>merged · #1366"]
  t_table_detection["table-detection<br/>merged · #1378"]
  t_table_pillbox_view["table-pillbox-view<br/>merged · #1379"]
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_content,t_ladder,t_markdown_adapter,t_number_reader,t_numbers_in_text,t_python_package,t_redaction,t_sheets_entry,t_table_detection,t_table_pillbox_view done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [content](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/content.md) | merged · #1370 | 1 | 10m | Claude Code |
| [ladder](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/ladder.md) | merged · #1374 | 2 | 15m | Claude Code |
| [markdown-adapter](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/markdown-adapter.md) | merged · #1376 | 1 | 12m | Claude Code |
| [number-reader](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/number-reader.md) | merged · #1365 | 1 | 8m | Claude Code |
| [numbers-in-text](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/numbers-in-text.md) | merged · #1369 | 1 | 9m | Claude Code |
| [python-package](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/python-package.md) | merged · #1372 | 1 | 9m | Claude Code |
| [redaction](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/redaction.md) | merged · #1373 | 1 | 10m | Claude Code |
| [sheets-entry](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/sheets-entry.md) | merged · #1366 | 1 | 8m | Claude Code |
| [table-detection](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/table-detection.md) | merged · #1378 | 1 | 11m | Claude Code |
| [table-pillbox-view](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1363-refactor-after-sealing/tasks/table-pillbox-view.md) | merged · #1379 | 2 | 13m | Claude Code |
| **Total** | 10 done | 12 | 1h 51m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

## Session lines

- [run content v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52627892626), published: Sprint session in run mode: 29 turns, 8m, on `claude-opus-5-6` at medium effort.
- [run ladder v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52627895515), published: Sprint session in run mode: 35 turns, 9m, on `claude-opus-5-6` at medium effort.
- [run markdown-adapter v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52627898308), published: Sprint session in run mode: 76 turns, 11m, on `claude-opus-5-6` at medium effort.
- [run number-reader v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52627901498), published: Sprint session in run mode: 26 turns, 6m, on `claude-opus-5-6` at medium effort.
- [run numbers-in-text v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52628023113), published: Sprint session in run mode: 27 turns, 7m, on `claude-opus-5-6` at medium effort.
- [run python-package v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52628026148), published: Sprint session in run mode: 29 turns, 7m, on `claude-opus-5-6` at medium effort.
- [run redaction v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52628028803), published: Sprint session in run mode: 27 turns, 9m, on `claude-opus-5-6` at medium effort.
- [run sheets-entry v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52628031306), published: Sprint session in run mode: 28 turns, 7m, on `claude-opus-5-6` at medium effort.
- [run table-detection v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52628123920), published: Sprint session in run mode: 35 turns, 10m, on `claude-opus-5-6` at medium effort.
- [run table-pillbox-view v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52628126788), published: Sprint session in run mode: 37 turns, 9m, on `claude-opus-5-6` at medium effort.
- [conflict table-pillbox-view v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52630341566), published: Sprint session in conflict mode: 17 turns, 1m, on `claude-opus-5-6` at medium effort.
- [conflict ladder v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52630344791), published: Sprint session in conflict mode: 18 turns, 1m, on `claude-opus-5-6` at medium effort.

## Sprint skill retro

Read from the sprint dashboard, the run records, each session's output folder, the commits on `main`, and the sprint controller's code. Every task merged from its first `run` session, with no retry, replan, or halt. Two conflict sessions were the only extra tries.

Running the ten passes side by side worked. The sprint took 26 minutes, inside the plan's 25 to 35, where sprint 1242 took 1 hour 28 minutes for ten tasks in one chain. The two conflicts were in test files, and none was in a generated library. The sessions reported a cost of $54.80 in total, above the plan's "at most $48" (sum of the session statistics).

The 1 hour 51 minutes of agent time split into 90 minutes inside the sessions and 21 minutes of workflow steps around them.

1. **Shorten the wait between one merge and the next.** Half of the sprint was a queue of finished pull requests.
   - **The wait:** The last `run` session ended at 22:43:45 UTC, with seven pull requests still open. They merged one at a time, and the last merged at 22:56:57, 13 minutes later.
   - **The cause:** `main` accepts only an up-to-date branch, so the sprint controller updates one pull request, its checks run, it merges, and the next update starts. Each turn took 85 to 131 seconds.
   - **Where a turn goes:** The four JavaScript suites and the Sheets build check took about 16 seconds together, run one after another in this session. Most of a turn is therefore something else: setup, installs, the other checks, and the sprint controller's passes. The records given to this session do not split it further.
   - **Estimate:** A turn of 1 minute would have ended the sprint about 6 minutes sooner. One check run for all seven pull requests would have saved about 10 minutes. Neither changes the agent time much.

2. **Give each shared test file to one task.** The plan's rule on another task's file covers the ten product files alone, and the sessions also edited the tests.
   - **The conflicts:** `content` and `table-pillbox-view` both deleted repeated press tests in the table pillbox tests. `content` and `ladder` both corrected the same false comment in the source check tests.
   - **The cost:** Two of the sprint's 12 tries, 5 minutes of agent time, and $1.36. The conflicts did not lengthen the sprint, because other pull requests merged while both sessions ran.
   - **Other shared test files:** Three tasks changed the number tests, and two changed the test helpers, with no conflict.
   - **Related:** [#1119](https://github.com/ArieFisher/dynamic-rounding/issues/1119) asks for a similar check on sections of the design document.

3. **Tell the cleanup review which test edits a refactor pass can make.** In three of the ten sessions, `number-reader`, `numbers-in-text`, and `table-pillbox-view`, the cleanup review proposed test changes that the session had to drop. A Group A cleanup allows few test edits, and the cleanup review's prompt does not say so: it holds the intent of the change and the diff, and nothing else. The five cleanup review subagents used about 18% of the tokens in the ten cost reports. The records do not show how much of that went to the dropped findings.
