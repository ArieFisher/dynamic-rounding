---
plan_version: 1
---

# Sprint: simplify new table shapes

## Intent

Three pull requests of the sprint `new-table-shapes` have had no cleanup pull request since they merged: [1191](https://github.com/ArieFisher/dynamic-rounding/pull/1191), [1192](https://github.com/ArieFisher/dynamic-rounding/pull/1192), and [1196](https://github.com/ArieFisher/dynamic-rounding/pull/1196). The sprint's other two, [1189](https://github.com/ArieFisher/dynamic-rounding/pull/1189) and [1190](https://github.com/ArieFisher/dynamic-rounding/pull/1190), had one each: [1202](https://github.com/ArieFisher/dynamic-rounding/pull/1202) and [1205](https://github.com/ArieFisher/dynamic-rounding/pull/1205).

Once this sprint ends, the code each of the three pull requests added holds no cleanup that `/simplify` finds and that needs no decision from the product manager. Nothing a user can see changes.

## Tasks

| Order | Task | Pull request | Commit on `main` |
| --- | --- | --- | --- |
| 1 | `label-value-column` | 1191 | `f9aca3f4c02e9221ce29be9b0959c3af5cac7239` |
| 2 | `delimited-extension` | 1192 | `572a9c3b5be0ae95d927dcf1cab8184257f475cb` |
| 3 | `delimited-plugin` | 1196 | `e352acdd1c1b003c9e9b9dcc2ede4dc2e0128f6b` |

The product manager set the order. The tasks run in a chain because their files collide: the first two both edit table detection, the test helpers, and the test page check, and the last two both edit the capability map and the design document. All three edit the vocabulary.

## Agent

Every task file holds `agent: claude`. The product manager asked for Claude Code, Opus 5.6, and medium effort, and `/simplify` ships with Claude Code alone. The agent table's coding row for Claude Code holds the alias `opus` at medium effort. The session lines on pull requests 1192 and 1196 show that alias running Opus 5.6. The alias follows the newest Opus model, so a newer release during the sprint would change the model.

## How each task runs `/simplify`

- **The target is a commit, not a pull request number.** A sprint session holds no GitHub credential, so the session cannot read a pull request. Each task file gives the commit, and `git show <commit>` prints the whole change.
- **The cleanups land on today's code.** Read each finding against the file as it stands on `main`. Drop a finding about code that a later pull request already changed.
- **The scope is the code the commit added or changed,** with its tests, comments, and documents. A cleanup may edit another file only to reuse a helper there, to move shared code there, or to update a caller.

## What a task may change

The four conditions under "Test a plan for simplicity before it is final" in `AGENTS.md` hold for every cleanup, with one addition for tests:

- **Product code first, in its own commits.** The existing suites pass on those commits with no test edit but a rename.
- **Test code second, in its own commits.** A test cleanup may move cases into one case table or a shared helper. Each input and its expected result stay, unless another assertion repeats both exactly.
- **A finding that needs a decision becomes a follow-up issue.** Examples are a visible change, a changed result, or a departure from `docs/design.md`. Search `docs/sprint-plans/1186-new-table-shapes/sprint.md` first: a choice recorded there is settled and gets no issue.
- **A comment that holds a reason stays,** unless the code no longer needs the reason.

A task whose `/simplify` run leaves nothing to change ends with a no-change result.

## Acceptance tests for every task

Each task file points here:

- `summary.md` lists each `/simplify` finding in one line, with its result: fixed, dropped with the reason, or opened as a follow-up issue.
- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, and `node claude-code-plugin/tests.js` pass.
- `node scripts/comment-pointers.js --check` passes.
- `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- The change edits no path the publish step of `.github/workflows/sprint-session.yml` lists as protected. `scripts/build-sheets.js` is one; running it is allowed.

## Alternatives rejected

- **One task for all three pull requests.** The three hold about 600 lines of product and check script code and 750 lines of tests, too much for one reviewable pull request.
- **Three tasks in parallel.** Their shared files would conflict, and each conflict costs one more session.
- **A refactor pass over whole files.** It would reach code that these pull requests never touched.

## Simplicity

1. **Altitude.** Each task starts from one commit's diff and may move a fix to the shared function under it, so a cleanup can land at the depth of its cause.
2. **Size.** The plan adds no code. By `git blame` at `e2712f1`, `main` still holds these lines from each commit, generated files left out: 120 of product and check script code from 1191, 383 from 1192, and 94 from 1196. Each task's product code ends no larger than it started, or the pull request states why.
3. **Reuse and duplicates.** Finding them is part of each task. The chain lets a later task reuse a helper that an earlier one made.
4. **Removals.** The plan needs no new setting, script, or workflow change. The agent table already holds the LLM and the effort, so no task file repeats them.
5. **Orphans.** Each task removes what its own cleanup leaves with no reader.
6. **Efficiency and bounds.** Three sessions, each under the turn cap and the sprint controller's try cap. The `/simplify` run happens once per task.
7. **Vocabulary.** No new term. The tasks touch "geometry probe", "label-and-value column", "delimited block", "field", "labeled block", "text table step", and "test page check".
8. **Current behavior.** Run at `e2712f1`: the build check passes, and the suites pass with 916 Sheets, 92 doc-example, 6,698 extension, and 140 plugin checks. No defect is claimed.

## Dependency graph

```mermaid
flowchart TD
  t_delimited_extension["delimited-extension"]
  t_delimited_plugin["delimited-plugin"]
  t_label_value_column["label-value-column"]
  t_label_value_column --> t_delimited_extension
  t_delimited_extension --> t_delimited_plugin
```

# Sprint Log

## Sprint dashboard

> [!TIP]
> **Complete**
>
> - 3 of 3 tasks done
> - 33m elapsed
> - 3 tries · 29m agent time

```mermaid
flowchart TD
  t_delimited_extension["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1207-simplify-new-table-shapes/tasks/delimited-extension.md'>delimited-extension</a><br/>merged · #1210"]
  t_delimited_plugin["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1207-simplify-new-table-shapes/tasks/delimited-plugin.md'>delimited-plugin</a><br/>merged · #1213"]
  t_label_value_column["<a style='text-decoration:underline' href='https://github.com/ArieFisher/dynamic-rounding/blob/main/docs/sprint-plans/1207-simplify-new-table-shapes/tasks/label-value-column.md'>label-value-column</a><br/>merged · #1209"]
  t_label_value_column --> t_delimited_extension
  t_delimited_extension --> t_delimited_plugin
  classDef done fill:#dafbe1,stroke:#1a7f37,color:#1f2328
  class t_delimited_extension,t_delimited_plugin,t_label_value_column done
  classDef progress fill:#fff8c5,stroke:#9a6700,color:#1f2328
  classDef ready fill:#ffffff,stroke:#0969da,stroke-width:4px,color:#1f2328
  classDef failed fill:#ffebe9,stroke:#cf222e,color:#1f2328
```

### Tasks

| Task | Result | Tries | Agent time | Ran on |
| --- | --- | ---: | ---: | --- |
| label-value-column | merged · #1209 | 1 | 8m | Claude Code |
| delimited-extension | merged · #1210 | 1 | 11m | Claude Code |
| delimited-plugin | merged · #1213 | 1 | 10m | Claude Code |
| **Total** | 3 done | 3 | 29m |  |

Agent time: the total length of the sessions' workflow runs.

Claude Code runs `opus` at medium effort for tasks; Claude Code runs `opus` at high effort for replans and the retrospective session; opencode runs `deepseek-ai/DeepSeek-V4.1-Flash-1214` at high effort for tasks.

## Session lines

- [run label-value-column v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50978311501), published: Sprint session in run mode: 43 turns, 6m, on `claude-opus-5-6` at medium effort.
- [run delimited-extension v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50979808848), published: Sprint session in run mode: 45 turns, 9m, on `claude-opus-5-6` at medium effort.
- [run delimited-plugin v1](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50981708457), published: Sprint session in run mode: 32 turns, 8m, on `claude-opus-5-6` at medium effort.

## Improvements

Read from the sprint dashboard, the run records, each session's output folder, and the commits on `main`. Every task merged on its first try, with no retry, conflict session, replan, or halt, so neither improvement would have saved a try. The first could have saved agent time (estimate).

1. **Have the cleanup review check the test rules, and lift its limit of 5 findings on a large change.** The whole sprint, 29 minutes of agent time, cleaned up code that had already merged from sprint `new-table-shapes`. Two gaps in the cleanup-review skill match what `/simplify` found here:
   - **No angle reads the "Tests" rule under "Code style" in `AGENTS.md`.** The vocabulary angle checks only the comment rules there. Pull request 1191 merged six near-identical geometry probe tests, although that rule asks for one case table. This sprint merged them into one table, and [#1209](https://github.com/ArieFisher/dynamic-rounding/pull/1209) removed 38 more lines than it added in that test file. All three sessions fixed repeated test code (read from each `summary.md`).
   - **Each angle returns at most 5 findings, whatever the size of the change.** Pull request 1192 added 915 lines, tests and documents included. On that commit, `/simplify` returned 8 findings under simplification alone, and the `delimited-extension` session ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50979808848)) fixed 6 of them. Whether the limit hid any of them in the first sprint is not known: four fix commits followed that feature's first commit, so some of the code may be newer than its cleanup review.

   The change: the reuse angle also reads the "Tests" rule, and the limit grows with the size of the diff. It would make a later cleanup sprint smaller, not remove the need for one: in this sprint the cleanup review still found cleanups in all three tasks right after `/simplify` ran.
2. **Give a run session the open follow-up issues.** [#1199](https://github.com/ArieFisher/dynamic-rounding/issues/1199) already holds this change, and this sprint adds a second case. The `delimited-plugin` session ([run](https://github.com/ArieFisher/dynamic-rounding/actions/runs/50981708457)) wrote [#1211](https://github.com/ArieFisher/dynamic-rounding/issues/1211) and [#1212](https://github.com/ArieFisher/dynamic-rounding/issues/1212), and stated that it could not search the open issues first. The plan lists three known issues in that task file so that the session would not file them again. Neither new issue repeats an open follow-up issue, so the gap again cost nothing.
