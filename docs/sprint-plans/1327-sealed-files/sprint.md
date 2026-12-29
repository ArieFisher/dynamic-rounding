---
plan_version: 1
claude_effort: high
---

# Sprint: sealed files

## Intent

The product manager chose this design on 2026-12-29. Today most JavaScript source files put every name they declare in one shared scope. A second function of the same name replaces the first with no error in the extension and in Google Sheets, and stops the plugin library from loading. Two correct changes can therefore merge with no conflict and break each other.

Once this sprint ends:

1. Every script the extension loads, and the Sheets entry source, is a sealed file, except the constants file, which holds data alone.
2. Joining files cannot change what a name means, because each file carries its own scope into the Sheets library and the plugin library.
3. A check in the extension suite fails on a repeated top-level name, on a file that is not sealed, and on a read of a public name that does not exist.
4. The Sheets library declares 12 top-level names in place of 249.

Nothing a user can see changes, with one exception under "Decisions".

## What merges with this plan

The plan's pull request also holds three changes to protected paths, which no sprint session can make:

- **The build works out the plugin library's export line.** The build script held a list of five names. Sealing `core/ladder.js`, `core/table.js`, and `core/delimited.js` would have broken the list. The build now exports every name the joined files declare at the top level: 238 names today, and 12 once the core files are sealed. The plugin's own import statements name what it reads, and the plugin fails to load on a name the library lacks.
- **A plan can hold the effort of its task sessions on Claude Code.** The `claude_effort` key applies to one sprint. A plan without the key runs at the agent table's effort, which is medium.
- **The cleanup review checks the rule for tests, and its limit on findings grows with the change,** as [#1215](https://github.com/ArieFisher/dynamic-rounding/issues/1215) asks. Each task's session runs that review. The product manager chose this over a `/simplify` run in each task, which would repeat most of the review.

## Decisions

The product manager's choice on 2026-12-29:

- **Each file is sealed and exposes one public name, and a check holds the rule.** Rejected: JavaScript's import statements. The extension would need a build step and a bundling tool, and would ship generated code.
- **Tasks whose files share a scope form a chain,** as [#1326](https://github.com/ArieFisher/dynamic-rounding/issues/1326) asks for refactor passes.
- **The Sheets library's helper functions are no longer callable.** The library documents `ROUND_DYNAMIC` alone. A user's own script that calls one of the library's helpers, such as `toNumber`, stops working. The task adds a changelog entry.
- **`content.js`, `sidebar.js`, and `background.js` are sealed too, last.** Each is the last script its context loads. With every other file sealed, none of the three can replace another file's name, so the last two tasks add one uniform rule and strict mode, and no further protection. Their cost is about 25 to 30 minutes and two sessions (estimate).
- **Claude Code runs every task, on Opus at high effort.** Every task file holds `agent: claude`. In one chain, each slow session delays the whole sprint. The plan's `claude_effort` key sets the effort for this sprint alone.

Recommended, and approved by merging this plan:

- **A name only the tests read joins the package object, under a comment that says so.** 75 names are in this group (count by script). Rejected: rewriting each test to go through public functions, a larger change that belongs in its own sprint.
- **The tests keep their bare names.** The suite's setup copies each package object's names into the suite's scope, so about 2,500 references in the tests stay as they are.
- **The number library's, table package's, and capture package's index files go.** Each one groups names that the sealed files' own package objects then hold.

## Design

### A sealed file

A sealed file holds one top-level declaration: a constant whose value is the package object that a function returns. Everything else sits inside the function. The application model, the event bus, the log buffer, and the toast view already have this form.

```js
const DR_ROUNDING = (() => {
  'use strict';

  const EPSILON = 1e-9;

  function magnitudeOf(num) { /* ... */ }

  return {
    magnitudeOf,
  };
})();
```

- **Callers write the package object's name each time,** as in `DR_ROUNDING.magnitudeOf(num)`. The check can then read every use from the text, and a test can replace a function on the object. A caller that copies a function into a local name hides the use from the check.
- **The package object is not frozen,** because tests replace functions on it.
- **A constant that another file reads as it loads works as today,** because the load order stays the same.
- **Strict mode applies to each sealed file.** The plugin library is a module, which always runs in strict mode, and the other two platforms run the same code outside it today. A scan of every source found nothing that strict mode changes: no write to an undeclared name, and no text that strict mode rejects.
- **A variable the tests reset gets a getter and a setter** on the package object, because a plain copy would hold the old value.

### Names

| File | Package object | Top-level names today | Read by other sources |
| --- | --- | ---: | ---: |
| `core/rounding.js` | `DR_ROUNDING` | 9 | 8 |
| `core/reader.js` | `DR_READER` | 24 | 15 |
| `core/settings.js` | `DR_SETTINGS` | 8 | 8 |
| `core/numbers-in-text.js` | `DR_NUMBERS_IN_TEXT` | 54 | 25 |
| `core/dates.js` | `DR_DATES` | 65 | 21 |
| `core/write-back.js` | `DR_WRITE_BACK` | 6 | 2 |
| `core/identifiers.js` | `DR_IDENTIFIERS` | 40 | 10 |
| `core/ladder.js` | `DR_LADDER` | 11 | 1 |
| `core/table.js` | `DR_TABLE_STEP` | 9 | 5 |
| `core/delimited.js` | `DR_DELIMITED` | 10 | 2 |
| `lib/dr-number/metrics.js` | `DR_LENS_METRICS` | 6 | 6 |
| `lib/dr-table/cells.js` | `DR_CELLS` | 21 | 12 |
| `lib/dr-table/adapters.js` | `DR_ADAPTERS` | 25 | 12 |
| `lib/dr-table/classify.js` | `DR_CLASSIFY` | 7 | 3 |
| `lib/dr-table/detect.js` | `DR_DETECTION` | 58 | 19 |
| `lib/dr-simplify/placement.js` | `DR_PLACEMENT` | 3 | 2 |
| `lib/dr-capture/state.js` | `DR_CAPTURE_STATE` | 2 | 1 |
| `lib/dr-capture/redact.js` | `DR_REDACTION` | 26 | 2 |
| `table-pillbox-view.js` | `DR_TABLE_PILLBOX_VIEW` | 48 | 10 |
| `content.js` | `DR_CONTROLLER` | 60 | 0 |
| `sidebar.js` | `DR_SIDEBAR` | 87 | 0 |
| `background.js` | none: no source or test reads it | 20 | 0 |
| `js/src/entry.js` | `DR_SHEETS_ENTRY` | 13 | 0 |

Paths start at `chrome-extension/`, except the last. The counts come from a syntax tree of each file at 89d5054, and include reads by the index files that go. A name only the tests read is not in the last column.

Two files stay special:

- **The Sheets entry source** also declares `ROUND_DYNAMIC` as a top-level function with its comment block, because Google Sheets reads the help card from there. The function calls `DR_SHEETS_ENTRY`.
- **The constants file** declares two constants, the settings contract and the detection settings. Both are data with no private name to hold.

### The check

The check is a test in the extension suite. It reads each list of files that load together from the place that defines the list: the manifest for the content scripts, the sidebar's page, the service worker's own import call, and the section markers of the two built libraries. An empty list fails.

1. No two files that load together declare the same top-level name. The check reads the names with the build self-test's own reader, `topLevelNames`.
2. Each file is sealed, apart from the two special files above and the files on one list in the check, the files not sealed yet. A sealed file on that list also fails, so each task shortens the list. The last task removes it.
3. Each read of a name on a package object, in a source or in the plugin's own files, is a name that object holds.

A prototype of rules 1 and 3 runs in under 0.1 seconds. It passed on sealed code and failed on a planted repeated name and on a planted rename.

The check cannot see a name built while the code runs, such as `DR_READER[name]`. No source does this today.

### Order

One chain of nine tasks. Each task rewrites calls in files that other tasks seal, and each shortens the check's list, so no two can run side by side.

- `seal-check` goes first, because every later task shortens its list and uses its setup.
- The core files come next, in load order. They feed all three platforms, and they hold the most names.
- `seal-sidebar` goes last and removes the list.

Estimate: 1.5 to 2 hours, from the 1 hour 28 minutes that sprint 1242 took for a chain of ten. Those sessions ran at medium effort, so high effort can take longer.

## Acceptance tests for every task

Each task file points here:

- `node scripts/build-sheets.js --check`, `node js/tests.js`, `node js/doc-tests.js`, `node chrome-extension/tests.js`, `node claude-code-plugin/tests.js`, and `node scripts/build-sheets-test.js` pass at the branch head.
- No existing assertion loses its case. A test changes only in how it reaches or replaces a name, or because it asserts the form the task removes, and the pull request names each assertion of that second kind.
- Each package object holds only names that another source or a test reads. The names only tests read sit together under a comment that says so.
- Inside each file the task seals, the diff with white space ignored changes only the wrapper, the package object, and the calls to other package objects. A comment the change makes false is corrected.
- The check's list of files not sealed yet names none of the task's files.
- `node scripts/comment-pointers.js --check` passes, and `scripts/check-forbidden-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
- The change edits no path the publish step of `.github/workflows/sprint-session.yml` lists as protected. Running `scripts/build-sheets.js` is allowed.

## Simplicity

Measured on a prototype that sealed 20 of the files by script, on `main` at 89d5054. It ran in a scratch copy and was then left out of the repository.

1. **Altitude.** The seal removes the shared scope, which is the cause. The check alone would find repeated names and leave every private helper open to other files.
2. **Size.** The code grows. The wrappers and package objects add 170 lines for the ten core files and 370 for all 20. The three index files take 145 lines away. About 300 references between files change. Most of each diff is indentation, which a reviewer can hide. `sidebar.js`, `background.js`, and the entry source are not measured.
3. **Reuse and duplicates.** The form is the one four files already have. The check reads top-level names with `topLevelNames` and `repeats` from `scripts/build-sheets-test.js`, which a task moves to a file both suites load. Run on the 30 sources of the extension, `topLevelNames` gave the same names as a line pattern.
4. **Removals.** Three index files, and the tests that hold two of them in line with their sources.
5. **Orphans.** The index files lose their last readers, so the tasks that seal their sources delete them.
6. **Efficiency and bounds.** Rounding a table of 20,000 cells took 1,151 ms before and 1,139 ms after in the Sheets library, with the same result. The check reads each source once.
7. **Vocabulary.** "Package object" widens to the one public name of any sealed file. "Sealed file" is new and needs a row. The rows "number library" and "package object" name the index files, and change with them.
8. **Current behavior.** With the ten core files sealed, the Sheets, doc example, and plugin suites pass, once the tests have the public names. The extension suite fails 9 assertions, and with 20 files sealed it fails 20. Each one is a test that loads part of the code, replaces a function in the shared scope, or asserts the old form. No rounding, reading, or detection rule failed. A group that stops early counts as one failure, so a session can meet more behind it.

## Dependency graph

```mermaid
flowchart TD
  t_seal_capture["seal-capture"]
  t_seal_check["seal-check"]
  t_seal_controller["seal-controller"]
  t_seal_number_files["seal-number-files"]
  t_seal_pillbox_view["seal-pillbox-view"]
  t_seal_sidebar["seal-sidebar"]
  t_seal_table_adapters["seal-table-adapters"]
  t_seal_table_step["seal-table-step"]
  t_seal_text_files["seal-text-files"]
  t_seal_table_adapters --> t_seal_capture
  t_seal_pillbox_view --> t_seal_controller
  t_seal_check --> t_seal_number_files
  t_seal_capture --> t_seal_pillbox_view
  t_seal_controller --> t_seal_sidebar
  t_seal_table_step --> t_seal_table_adapters
  t_seal_text_files --> t_seal_table_step
  t_seal_number_files --> t_seal_text_files
```
