---
plan_version: 1
---

# Sprint: refactor the next ten changed files

## Intent

The product manager asked on 2026-12-27 for a second sprint that refactors ten more files. The first, [1242](https://github.com/ArieFisher/dynamic-rounding/pull/1242), covered the ten most changed product files.

Once this sprint ends, each file below has had a `full`-mode pass of the refactor skill, and every Group A cleanup the pass made and kept has merged. Nothing a user can see changes.

| Task | File | Lines | Lines added since its last pass | Last pass |
| --- | --- | ---: | ---: | --- |
| `delimited` | `chrome-extension/core/delimited.js` | 168 | 168 | none |
| `event-bus` | `chrome-extension/app/bus.js` | 333 | 84 | [918](https://github.com/ArieFisher/dynamic-rounding/pull/918) |
| `lens-metrics` | `chrome-extension/lib/dr-number/metrics.js` | 70 | 70 | none |
| `sidebar-page` | `chrome-extension/sidebar.html` | 474 | 35 | [918](https://github.com/ArieFisher/dynamic-rounding/pull/918) |
| `dates` | `chrome-extension/core/dates.js` | 414 | 27 | [1159](https://github.com/ArieFisher/dynamic-rounding/pull/1159) |
| `python-package` | `python/dynamic_rounding/__init__.py` | 272 | 27 | [862](https://github.com/ArieFisher/dynamic-rounding/pull/862) |
| `redaction` | `chrome-extension/lib/dr-capture/redact.js` | 465 | 26 | [983](https://github.com/ArieFisher/dynamic-rounding/pull/983) |
| `number-library` | `chrome-extension/lib/dr-number/index.js` | 90 | 23 | [903](https://github.com/ArieFisher/dynamic-rounding/pull/903) |
| `constants` | `chrome-extension/constants.js` | 121 | 19 | [856](https://github.com/ArieFisher/dynamic-rounding/pull/856) |
| `text-table` | `claude-code-plugin/hooks/text-table.js` | 33 | 14 | [865](https://github.com/ArieFisher/dynamic-rounding/pull/865) |

The line counts come from `git diff --numstat` between each last pass and `main` at c212c26. A last pass is a refactor pull request that covered the whole file, in either mode of the skill. A cleanup of one pull request's change does not count as one, so `delimited.js`, which [1202](https://github.com/ArieFisher/dynamic-rounding/pull/1202) cleaned up for one change, has none. A file with no pass counts every line.

## Out of this sprint

- **Every Group B finding.** The pass discards each one: no issue, no plan-change issue, and no text in the pull request. A later pass can find it again.
- **Every file outside the table,** except the edits a Group A cleanup in a listed file makes to other files under the refactor skill's own rules.
- **Every protected path,** which the publish step of `.github/workflows/sprint-session.yml` lists. A sprint session cannot publish a change to one.

## Decisions

The product manager's choice on 2026-12-27:

- **The passes run side by side.** Only the three tasks whose files feed the same generated libraries wait for each other. Rejected: one chain of ten tasks, about 1 hour 30 minutes.

Recommended, and approved by merging this plan:

- **The next ten product files with the most lines added since their last pass.** The file after them, `chrome-extension/core/table.js`, has 12.
- **Claude Code runs every task,** as in sprint 1242. Every task file holds `agent: claude`. Estimate: 35 to 45 minutes and $48, from about $4.80 for each refactor session in sprint 1157. Rejected: opencode, where a refactor session took 20 to 63 minutes in that sprint.
- **One task per file, Group B findings discarded, and the cleanup review in every task,** as in sprint 1242. In each of that sprint's ten sessions, the cleanup review led to at least one cleanup.

## How a task runs the refactor skill

Follow the section of the same name in `docs/sprint-plans/1242-refactor-changed-files/sprint.md`, on the one file the task names, with these changes:

- **Known open issues:** The list below replaces that plan's list.
- **The review subagent:** Other tasks merge while this one runs. Compare the branch with its merge base, as `git diff origin/main...HEAD` does, so no other task's change shows in the diff.
- **Another task's file:** Leave a cleanup in a file the table gives to another task to that task, unless a cleanup in this task's own file needs the edit.

## Known open issues

A sprint session cannot search the open issues. These already hold known limits of the listed files. Leave each limit as it is, and open no second issue for it:

- [1104](https://github.com/ArieFisher/dynamic-rounding/issues/1104): the lens preview keeps old samples after a page edit that leaves the lens metrics unchanged.
- [1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193): numbers on separate lines of one quoted CSV or TSV field stay as written.
- [1194](https://github.com/ArieFisher/dynamic-rounding/issues/1194): a space before a quoted CSV number splits the number.
- [1212](https://github.com/ArieFisher/dynamic-rounding/issues/1212): the text table step could work out a cell's text piece facts.

## Acceptance tests for every task

Each task file points here. The items are those under "Acceptance tests for every task" in `docs/sprint-plans/1242-refactor-changed-files/sprint.md`. The `python-package` task file adds one for the Python tests.

## Design

### Side by side, with one chain

Two pull requests conflict only when they change the same or neighboring lines. In sprint 1242, which ran as one chain, nine of the ten merged changes applied with no conflict to the commit the sprint started from, and no two of the nine conflicted ([1257](https://github.com/ArieFisher/dynamic-rounding/issues/1257)). A shared vocabulary or test file therefore adds no dependency here. When two tasks do conflict, one short conflict session resolves the conflict.

The sprint-plan skill still says to chain tasks that edit the same files. This sprint departs from that text by the product manager's choice above, and issue 1257 holds the change to the skill.

`delimited`, `dates`, and `constants` form the one chain, most added lines first. The Sheets build joins `delimited.js` and `dates.js` into both generated libraries, and `constants.js` into the plugin library. Each of the three passes rebuilds a library, so a conflict there would sit in a generated file.

`number-library` stays outside the chain. Its file lists the functions of the number files, so a pass that adds or removes a function in `dates.js` or `metrics.js` also edits that list. Such a cleanup is rare, and a conflict session covers it.

### How many sessions run at once

The sprint controller starts up to 4 sessions in one pass (`CAPS.perPass` in `scripts/sprint-controller.js`), and a later pass can start more while those run. Eight tasks have no dependency, so up to eight sessions can run at once. If they reach Claude's 5-hour usage limit, the sprint halts, and the sprint controller ends that usage-limit halt after the limit resets.

## Simplicity

1. **Altitude.** The plan fixes no defect. Each pass reads a whole file, so it can merge code that several pull requests added separately, which a cleanup of one pull request's change cannot see.
2. **Size.** The plan adds this sprint folder and no product code. Each task's size is unknown until its find subagent runs, and its pull request shows the line counts.
3. **Reuse and duplicates.** The plan uses the refactor skill, the cleanup review, and the sprint workflows as they stand. It points to sprint 1242's text for the sprint form of a refactor pass and for the acceptance tests, so it adds no copy. [1170](https://github.com/ArieFisher/dynamic-rounding/issues/1170) asks for that text in the skill, a protected path that a person changes.
4. **Removals.** `number-library` and `text-table` hold short files and could come out. They stay because a file with no cleanup ends with a no-change result at the cost of one short session.
5. **Orphans.** None from the plan. A pass removes each function it finds with no caller, when the removal is Group A.
6. **Efficiency and bounds.** 10 tasks, with a longest path of three. Each pass runs one find subagent, one cleanup review of five subagents, and at most two review rounds; after the second round, the session reverts each cleanup that still has a defect. A task gets 2 tries at one plan version, and the sprint gets 3 replans (`CAPS` in `scripts/sprint-controller.js`).
7. **Vocabulary.** The plan uses "cleanup review", "no-change result", and "agent" as the vocabulary defines them. It adds no concept.
8. **Current behavior.** The plan claims no defect. On `main` at c212c26, every listed file exists with the line count above, and every command in the first acceptance test passes, as does `pytest python`.

## Dependency graph

```mermaid
flowchart TD
  t_constants["constants"]
  t_dates["dates"]
  t_delimited["delimited"]
  t_event_bus["event-bus"]
  t_lens_metrics["lens-metrics"]
  t_number_library["number-library"]
  t_python_package["python-package"]
  t_redaction["redaction"]
  t_sidebar_page["sidebar-page"]
  t_text_table["text-table"]
  t_dates --> t_constants
  t_delimited --> t_dates
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 10 of 10 tasks done
> - 35m elapsed
> - 11 tries · 1h 9m agent time

```mermaid
flowchart TD
  t_constants["constants<br/>merged · #1272"]
  t_dates["dates<br/>merged · #1271"]
  t_delimited["delimited<br/>merged · #1264"]
  t_event_bus["event-bus<br/>merged · #1266"]
  t_lens_metrics["lens-metrics<br/>merged · #1261"]
  t_number_library["number-library<br/>merged · #1263"]
  t_python_package["python-package<br/>merged · #1268"]
  t_redaction["redaction<br/>merged · #1270"]
  t_sidebar_page["sidebar-page<br/>merged · #1265"]
  t_text_table["text-table<br/>merged · #1262"]
  t_dates --> t_constants
  t_delimited --> t_dates
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_constants,t_dates,t_delimited,t_event_bus,t_lens_metrics,t_number_library,t_python_package,t_redaction,t_sidebar_page,t_text_table done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [delimited](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/delimited.md) | merged · #1264 | 1 | 6m | Claude Code |
| [event-bus](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/event-bus.md) | merged · #1266 | 2 | 9m | Claude Code |
| [lens-metrics](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/lens-metrics.md) | merged · #1261 | 1 | 5m | Claude Code |
| [number-library](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/number-library.md) | merged · #1263 | 1 | 6m | Claude Code |
| [python-package](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/python-package.md) | merged · #1268 | 1 | 7m | Claude Code |
| [redaction](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/redaction.md) | merged · #1270 | 1 | 7m | Claude Code |
| [sidebar-page](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/sidebar-page.md) | merged · #1265 | 1 | 6m | Claude Code |
| [text-table](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/text-table.md) | merged · #1262 | 1 | 5m | Claude Code |
| [dates](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/dates.md) | merged · #1271 | 1 | 7m | Claude Code |
| [constants](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1259-refactor-next-files/tasks/constants.md) | merged · #1272 | 1 | 7m | Claude Code |
| **Total** | 10 done | 11 | 1h 9m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

## Session lines

- [run delimited v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187189480), published: Sprint session in run mode: 30 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run event-bus v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187191455), published: Sprint session in run mode: 32 turns, 6m, on `claude-opus-5-6` at medium effort.
- [run lens-metrics v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187193488), published: Sprint session in run mode: 23 turns, 4m, on `claude-opus-5-6` at medium effort.
- [run number-library v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187195306), published: Sprint session in run mode: 36 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run python-package v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187292265), published: Sprint session in run mode: 36 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run redaction v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187294286), published: Sprint session in run mode: 25 turns, 6m, on `claude-opus-5-6` at medium effort.
- [run sidebar-page v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187296093), published: Sprint session in run mode: 45 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run text-table v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187298253), published: Sprint session in run mode: 35 turns, 4m, on `claude-opus-5-6` at medium effort.
- [run event-bus v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52189055624), published: Sprint session in run mode: 11 turns, 1m, on `claude-opus-5-6` at medium effort.
- [run dates v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52189181778), published: Sprint session in run mode: 25 turns, 5m, on `claude-haiku-5-5`, `claude-opus-5-6` at medium effort.
- [run constants v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52190161556), published: Sprint session in run mode: 29 turns, 5m, on `claude-opus-5-6` at medium effort.

## Improvements

Read from the sprint dashboard, the run records, each session's output folder, the commits on `main`, and the sprint controller's code. The sprint had no retry, conflict session, replan, or halt. The first improvement would have shortened the sprint by about 9 minutes (estimate). The second would have saved its one extra try.

1. **Merge the pull request that other tasks wait on first.** `delimited` heads the sprint's one chain, and its pull request merged last of the first eight.
   - **The wait:** [#1264](https://github.com/ArieFisher/dynamic-rounding/pull/1264) opened at 23:26:06 UTC and merged at 23:37:09. `dates` started 4 seconds later, and `constants` waited on `dates`.
   - **The cause:** `main` accepts only an up-to-date branch, so each merge puts every other open pull request behind. A controller pass then updates each one that is behind, in no order that looks at the dependency graph (read from the code). The eight pull requests merged one at a time, about 90 seconds apart, and `delimited` came eighth.
   - **Estimate:** Merged second, at about 23:28:30, `delimited` would have let `dates` start about 9 minutes sooner. The sprint would then have taken about 26 minutes, not 35, for the same agent time.

   The change: a pass updates one task pull request at a time, starting with the one that the most unfinished tasks wait on. Updating one at a time also avoids check runs on branches that the next merge puts behind again.
2. **Read the merged pull requests last in a controller pass.** `event-bus` ran twice. Its pull request [#1266](https://github.com/ArieFisher/dynamic-rounding/pull/1266) merged at 23:35:59 UTC, and a second session ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52189055624)) started at 23:36:04. The second session found the work done and ended with a no-change result, after 1m 49s of agent time and about $0.45.
   - **The likely cause:** A pass reads the merged pull requests first and the open ones after. A pull request that merges between the two reads is in neither list, so its task looks ready. The times fit, but no log of that pass was available, so the cause is not proven.
   - **What the code does in that case:** Given a task in neither list, the pass's decision function starts the task again. When the task has already used its 2 tries, the function opens a plan-change issue instead, which starts a replan for a finished task. Given a task in both lists, it treats the task as done (checked by running the function on invented states).

   The change: a pass reads the session runs first, then the open pull requests, then the merged ones and the no-change results. A task that moves on during the pass then shows in at least one list.
3. **Run the refactor passes of different files side by side.** [#1257](https://github.com/ArieFisher/dynamic-rounding/issues/1257) already holds this change to the sprint-plan skill, and this sprint is its first test. Eight sessions ran at once, and no pull request needed a conflict session. The sprint took 35 minutes for 1 hour 9 minutes of agent time. Sprint `refactor-changed-files` took 1 hour 28 minutes for ten tasks in one chain, with 1 hour 15 minutes of agent time. Tasks that ran at once did edit the same files: `lens-metrics` and `number-library` both changed the number library's file, and `number-library` and `sidebar-page` both changed the vocabulary and the source check tests (read from the commits on `main`).
4. **Give a run session the open issues.** [#1199](https://github.com/ArieFisher/dynamic-rounding/issues/1199) already holds this change for the open follow-up issues, and this sprint shows that those alone can be too few. The `python-package` session ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52187292265)) reports that text such as "inf" in a Series still makes the whole call fail on `main`. It knew of [#224](https://github.com/ArieFisher/dynamic-rounding/issues/224) only from a research note, could not check whether that issue is still open, and wrote no new one. The list of open follow-up issues does not hold #224, so the issue is closed or lacks the label. If it is closed, no open follow-up issue holds the defect.
