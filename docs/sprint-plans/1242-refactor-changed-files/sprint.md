---
plan_version: 1
---

# Sprint: refactor the ten most changed files

## Intent

The product manager asked on 2026-12-27 for a sprint that refactors ten files. Recent sprints added new table shapes, delimited text, and TanStack tables, and most of that code has had no refactor pass over its whole file.

Once this sprint ends, each file below has had a `full`-mode pass of the refactor skill, and every Group A cleanup the pass made and kept has merged. Nothing a user can see changes.

| Order | Task | File | Lines | Lines added since its last pass | Last pass |
| ---: | --- | --- | ---: | ---: | --- |
| 1 | `markdown-adapter` | `claude-code-plugin/hooks/markdown-adapter.js` | 330 | 241 | [862](https://github.com/ArieFisher/dynamic-rounding/pull/862) |
| 2 | `table-adapters` | `chrome-extension/lib/dr-table/adapters.js` | 646 | 226 | [860](https://github.com/ArieFisher/dynamic-rounding/pull/860) |
| 3 | `table-detection` | `chrome-extension/lib/dr-table/detect.js` | 779 | 204 | [1002](https://github.com/ArieFisher/dynamic-rounding/pull/1002) |
| 4 | `cells` | `chrome-extension/lib/dr-table/cells.js` | 475 | 200 | [860](https://github.com/ArieFisher/dynamic-rounding/pull/860) |
| 5 | `content` | `chrome-extension/content.js` | 1,077 | 184 | [1165](https://github.com/ArieFisher/dynamic-rounding/pull/1165) |
| 6 | `model` | `chrome-extension/app/model.js` | 264 | 74 | [865](https://github.com/ArieFisher/dynamic-rounding/pull/865) |
| 7 | `table-pillbox-view` | `chrome-extension/table-pillbox-view.js` | 566 | 54 | [1005](https://github.com/ArieFisher/dynamic-rounding/pull/1005) |
| 8 | `sidebar` | `chrome-extension/sidebar.js` | 765 | 36 | [992](https://github.com/ArieFisher/dynamic-rounding/pull/992) |
| 9 | `capture-state` | `chrome-extension/lib/dr-capture/state.js` | 111 | 29 | [993](https://github.com/ArieFisher/dynamic-rounding/pull/993) |
| 10 | `classify` | `chrome-extension/lib/dr-table/classify.js` | 118 | 28 | [860](https://github.com/ArieFisher/dynamic-rounding/pull/860) |

The line counts come from `git diff --numstat` between each last pass and `main` at 64debdc. A last pass is a refactor pull request that covered the whole file, in either mode of the skill. A cleanup of one pull request's change does not count as one.

## Out of this sprint

- **Every Group B finding.** The pass discards each one: no issue, no plan-change issue, and no text in the pull request. A later pass can find it again.
- **Every file outside the table,** except the edits a Group A cleanup in a listed file makes to other files under the refactor skill's own rules.
- **Every protected path,** which the publish step of `.github/workflows/sprint-session.yml` lists. A sprint session cannot publish a change to one.

## Decisions

The product manager's choices on 2026-12-27:

- **The ten product files with the most lines added since their last pass.** Rejected: an extension-only list, and a list of repository scripts.
- **Claude Code runs every task.** Every task file holds `agent: claude`. The tasks form one chain, so each session's length adds to the sprint's elapsed time. In the sprint `month-day-and-hidden-copy`, a refactor session took 5 to 8 minutes and about $4.80 on Claude Code, and 20 to 63 minutes and about $0.12 on opencode. Estimate for this sprint: about 1 hour 10 minutes and $48. Rejected: opencode for every task, about 7 hours and $1; and the two in turn, about 4 hours and $25.

Recommended, and approved by merging this plan:

- **One task per file, each depending on the one before it,** as in the sprints `extension-refactor-pass` and `month-day-and-hidden-copy`.
- **The file with the most added lines goes first.** If the sprint halts, the files with the most new code are done.
- **Group B findings are discarded,** as in both earlier sprints.
- **The cleanup review runs in every task, before the review subagent.** The earlier plans did not say whether it runs, and two of seven sessions skipped it. In each of the five sessions that ran it, it found at least one cleanup the session made ([1170](https://github.com/ArieFisher/dynamic-rounding/issues/1170)).

## How a task runs the refactor skill

A sprint session in `run` mode runs the Orchestrator agent section of `.agents/skills/refactor/SKILL.md` in `full` mode, on the one file its task names. The session holds no GitHub credential and no reader of its chat, so these changes apply:

- **Step 1:** Note the start time. Work on the task branch the workflow checked out; create no other branch.
- **Step 2, the find subagent:** As written. A cleanup that would change a protected path is left out, and the find subagent writes it under `## Judgement calls` in the findings file.
- **Step 2, the cleanup review:** When the find subagent returns a commit, run the cleanup review next, on that commit. Make each Group A finding in one `refactor:` commit. Discard each Group B finding. When the find subagent returns `none`, skip the cleanup review.
- **Step 2, the review subagent:** As section 3 of the skill says, with the branch's full diff against `origin/main` in place of the one commit, so the reviewer reads the cleanup review's commit too. This review is the independent reviewer pass that `run` mode requires, so the session runs no second one.
- **Step 3:** As written.
- **Step 4:** Send no report. Each judgement call and each reverted cleanup goes into `pull-request.md`, one line each, under `## Judgement calls`. The Group B lines and the counts go nowhere.
- **Step 5:** As written: delete the findings files.
- **Step 6:** No push and no pull request. Write `pull-request.md` as the sprint-session skill states, with the cost report under `## Cost` in a `text` code block.
- **Steps 7 and 8:** None.
- **A defect on `main`:** One `follow-up-<n>.md` per issue, as the sprint-session skill states, in place of filing the issue. Write none for a defect that "Known open issues" lists.
- **No Group A cleanup:** When the pass finds none in the file, or reverts every one, the session makes no commit and writes `no-change.md` stating that the file needed no cleanup.

## Known open issues

A sprint session cannot search the open issues. These already hold known limits of the listed files. Leave each limit as it is, and open no second issue for it:

- [1104](https://github.com/ArieFisher/dynamic-rounding/issues/1104): the lens preview keeps old samples after a page edit that leaves the lens metrics unchanged.
- [1110](https://github.com/ArieFisher/dynamic-rounding/issues/1110): the list of quiet rows lives in three living documents.
- [1193](https://github.com/ArieFisher/dynamic-rounding/issues/1193): numbers on separate lines of one quoted CSV or TSV field stay as written.
- [1194](https://github.com/ArieFisher/dynamic-rounding/issues/1194): a space before a quoted CSV number splits the number.
- [1195](https://github.com/ArieFisher/dynamic-rounding/issues/1195): a code block that opens on a list marker line hides later tables from the plugin.
- [1211](https://github.com/ArieFisher/dynamic-rounding/issues/1211): a backslash before two or more backticks in a table cell stops the plugin for the whole reply.
- [1212](https://github.com/ArieFisher/dynamic-rounding/issues/1212): the text table step could work out a cell's text piece facts.
- [1230](https://github.com/ArieFisher/dynamic-rounding/issues/1230): a column the page takes out and puts back can lose its original numbers.
- [1231](https://github.com/ArieFisher/dynamic-rounding/issues/1231): a stacked table that breaks apart stays on in one part and turns off in the others.
- [1235](https://github.com/ArieFisher/dynamic-rounding/issues/1235): undrawn cells with several lines or a hidden fragment stay as written.

## Acceptance tests for every task

Each task file points here. A task that ends with a no-change result meets the first and the fourth item alone.

- `node scripts/build-sheets.js --check`, `node scripts/comment-pointers.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass at the branch head.
- `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- Each commit message on the branch starts with `refactor:`, or `docs:` for a documentation-only fix under bucket 1 of "Review findings" in `docs/conventions/reviews-and-issues.md`.
- No file under `docs/private/` is committed, and no findings file of the run is left there when the session ends.
- The change edits no protected path. Running `scripts/build-sheets.js` is allowed.
- `pull-request.md` holds `## Tested`, `## Manual tests`, `## Cost`, and the line `Review: approved`, and no Group B finding.

## Design

### One file per task

The refactor skill takes up to 10 files in one run, so one task could cover the whole list. Rejected: the ten files hold 5,131 lines, a session job stops at 60 minutes, and one pull request over ten files is harder to review and to revert than ten.

### A chain, not parallel tasks

The sprint controller starts up to 4 ready tasks in one pass. Cleanups in different files still edit the same files: the vocabulary, the design document, the code reasons document, and the extension's test pieces. Four of the listed files also sit in one table library and call each other. Parallel tasks would conflict, and each conflict costs one more session.

## Simplicity

1. **Altitude.** The plan fixes no defect. Each pass reads a whole file, so it can merge code that several pull requests added separately, which a cleanup of one pull request's change cannot see.
2. **Size.** The plan adds this sprint folder and no product code. Each task's size is unknown until its find subagent runs, and its pull request shows the line counts.
3. **Reuse and duplicates.** The plan uses the refactor skill, the cleanup review, and the sprint workflows as they stand. "How a task runs the refactor skill" is the third copy of the sprint form. Issue 1170 asks for one copy in the skill, a protected path that a person changes, and this plan does not wait for that change.
4. **Removals.** The chain could come out; it stays because the tasks share files. The cost report could come out; it stays because the refactor skill puts one in each pull request.
5. **Orphans.** None from the plan. A pass removes each function it finds with no caller, when the removal is Group A.
6. **Efficiency and bounds.** 10 tasks, one at a time. Each pass runs one find subagent, one cleanup review of five subagents, and at most two review rounds; after the second round, the session reverts each cleanup that still has a defect. A task gets 2 tries at one plan version, and the sprint gets 3 replans (`CAPS` in `scripts/sprint-controller.js`). A file with no cleanup ends with a no-change result and costs no replan.
7. **Vocabulary.** The plan uses "cleanup review", "no-change result", "agent", and "orchestrator agent" as the vocabulary defines them. It adds no concept.
8. **Current behavior.** The plan claims no defect. On `main` at 64debdc, every listed file exists with the line count above, and every command in the first acceptance test passes.

## Dependency graph

```mermaid
flowchart TD
  t_capture_state["capture-state"]
  t_cells["cells"]
  t_classify["classify"]
  t_content["content"]
  t_markdown_adapter["markdown-adapter"]
  t_model["model"]
  t_sidebar["sidebar"]
  t_table_adapters["table-adapters"]
  t_table_detection["table-detection"]
  t_table_pillbox_view["table-pillbox-view"]
  t_sidebar --> t_capture_state
  t_table_detection --> t_cells
  t_capture_state --> t_classify
  t_cells --> t_content
  t_content --> t_model
  t_table_pillbox_view --> t_sidebar
  t_markdown_adapter --> t_table_adapters
  t_table_adapters --> t_table_detection
  t_model --> t_table_pillbox_view
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 10 of 10 tasks done
> - 1h 28m elapsed
> - 10 tries · 1h 15m agent time

```mermaid
flowchart TD
  t_capture_state["capture-state<br/>merged · #1254"]
  t_cells["cells<br/>merged · #1249"]
  t_classify["classify<br/>merged · #1255"]
  t_content["content<br/>merged · #1250"]
  t_markdown_adapter["markdown-adapter<br/>merged · #1245"]
  t_model["model<br/>merged · #1251"]
  t_sidebar["sidebar<br/>merged · #1253"]
  t_table_adapters["table-adapters<br/>merged · #1247"]
  t_table_detection["table-detection<br/>merged · #1248"]
  t_table_pillbox_view["table-pillbox-view<br/>merged · #1252"]
  t_sidebar --> t_capture_state
  t_table_detection --> t_cells
  t_capture_state --> t_classify
  t_cells --> t_content
  t_content --> t_model
  t_table_pillbox_view --> t_sidebar
  t_markdown_adapter --> t_table_adapters
  t_table_adapters --> t_table_detection
  t_model --> t_table_pillbox_view
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_capture_state,t_cells,t_classify,t_content,t_markdown_adapter,t_model,t_sidebar,t_table_adapters,t_table_detection,t_table_pillbox_view done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| [markdown-adapter](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/markdown-adapter.md) | merged · #1245 | 1 | 8m | Claude Code |
| [table-adapters](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/table-adapters.md) | merged · #1247 | 1 | 9m | Claude Code |
| [table-detection](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/table-detection.md) | merged · #1248 | 1 | 9m | Claude Code |
| [cells](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/cells.md) | merged · #1249 | 1 | 7m | Claude Code |
| [content](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/content.md) | merged · #1250 | 1 | 8m | Claude Code |
| [model](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/model.md) | merged · #1251 | 1 | 6m | Claude Code |
| [table-pillbox-view](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/table-pillbox-view.md) | merged · #1252 | 1 | 6m | Claude Code |
| [sidebar](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/sidebar.md) | merged · #1253 | 1 | 6m | Claude Code |
| [capture-state](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/capture-state.md) | merged · #1254 | 1 | 6m | Claude Code |
| [classify](https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1242-refactor-changed-files/tasks/classify.md) | merged · #1255 | 1 | 7m | Claude Code |
| **Total** | 10 done | 10 | 1h 15m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

## Session lines

- [run markdown-adapter v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52145097240), published: Sprint session in run mode: 25 turns, 6m, on `claude-opus-5-6` at medium effort.
- [run table-adapters v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52146250168), published: Sprint session in run mode: 32 turns, 7m, on `claude-haiku-5-5`, `claude-opus-5-6` at medium effort.
- [run table-detection v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52147467826), published: Sprint session in run mode: 29 turns, 8m, on `claude-opus-5-6` at medium effort.
- [run cells v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52148709912), published: Sprint session in run mode: 26 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run content v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52149748764), published: Sprint session in run mode: 29 turns, 7m, on `claude-opus-5-6` at medium effort.
- [run model v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52151054280), published: Sprint session in run mode: 22 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run table-pillbox-view v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52152019503), published: Sprint session in run mode: 28 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run sidebar v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52152983999), published: Sprint session in run mode: 33 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run capture-state v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52153944154), published: Sprint session in run mode: 31 turns, 5m, on `claude-opus-5-6` at medium effort.
- [run classify v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/52154917372), published: Sprint session in run mode: 35 turns, 5m, on `claude-opus-5-6` at medium effort.

## Improvements

Read from the sprint dashboard, the run records, each session's output folder, and the commits on `main`. Every task merged on its first try, with no retry, conflict session, replan, or halt, so neither improvement would have saved a try or a halt. The first would have shortened the sprint (estimate), and the second would have saved planning work.

1. **Run the refactor passes of different files side by side.** The plan put the ten tasks in one chain because parallel tasks "would conflict". The merged changes do not bear that out.
   - **Time:** The ten sessions hold 1 hour 15 minutes of the 1 hour 28 minutes elapsed, and the waits between them hold about 12 minutes (computed from the run records). No two sessions ran at once.
   - **Conflicts:** Nine of the ten merged changes apply with no conflict to the commit the sprint started from. No two of those nine conflict with each other, and the three test suites pass on each one alone (checked by replaying the commits with git). Five changes edit the vocabulary and four edit the detection tests, on different lines.
   - **The one exception:** `capture-state` rewrote a test comment that `cells` had already changed. One dependency between the two tasks, or one conflict session, covers that case. The two conflict sessions of sprint `issue-sweep` took 4 minutes together.
   - **Estimate:** The sprint controller starts up to 4 ready tasks in one pass. Three groups of sessions, each as long as the longest session here (9 minutes), would have taken about 30 to 35 minutes, for the same agent time and cost. Sessions that run side by side do not see each other's cleanups, so their changes could overlap more than these did.

   The change: the sprint-plan skill has a refactor sprint add a dependency only where two passes rewrite the same generated library or are expected to edit the same lines. A shared vocabulary or test file alone does not call for one.
2. **Hold the sprint form of a refactor pass in the refactor skill, once.** [#1170](https://github.com/ArieFisher/dynamic-rounding/issues/1170) already holds this change. "How a task runs the refactor skill" in this plan is the third copy, as the plan's "Simplicity" says. This copy is the first to state that the cleanup review runs. All ten sessions ran it, and in each one it led to at least one cleanup the session made (read from each `summary.md` and cost report). In sprint `month-day-and-hidden-copy`, whose plan did not say, two of seven refactor sessions skipped it. This copy is therefore the text to move into the skill.
