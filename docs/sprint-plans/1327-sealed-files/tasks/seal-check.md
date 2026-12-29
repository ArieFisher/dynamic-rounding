---
id: seal-check
branch_prefix: refactor
agent: claude
plan_version: 1
---

## Goal

The extension suite holds the check "The check" in `sprint.md` describes, with a list of the files not sealed yet. The list holds every file in the table under "Names" there. The check and the build self-test share one reader of top-level names: `topLevelNames` and `repeats` move out of `scripts/build-sheets-test.js` to a file both load.

The suite's setup copies the names of each package object in the content scripts into the suite's scope, so a test can call a function by its bare name after its file is sealed.

The four files that already have the sealed form run in strict mode: the log buffer, the event bus, the application model, and the toast view.

`docs/design.md` states the rule and its reason, and points to the check's list for the files still to seal. `docs/vocabulary.md` holds a row for "sealed file" and the wider meaning of "package object".

## Acceptance tests

- Every item under "Acceptance tests for every task" in `sprint.md` passes.
- The check passes on the branch, and its own cases show it failing on each of these: a function name in two files outside the core folder that load together and that no other test reads, a constant name in two such files, a file with a second top-level name, a sealed file still on the list, a read of a name the package object lacks, and an empty list of files.
- The check's message names each repeated name.
- No product source changes other than the strict mode line in the four files.
