---
name: cleanup-review
version: 1
description: Run a cleanup review of a finished change before its pull request opens. Five read-only subagents each read the diff for one angle (altitude, simplification, efficiency, reuse, vocabulary), and the session then acts on their findings for one round. Use when the sprint-session skill or the user names this skill.
---

A cleanup review finds cleanups, never correctness bugs. The independent reviewer pass that "Review findings" in `AGENTS.md` requires finds those, and it runs after the cleanup review, so the reviewer reads the final code.

## 1. The diff

The diff runs from the merge base of `origin/main` and `HEAD` to the working tree, so it holds the branch's commits and any change not yet committed. When the diff is empty, end here and start no subagent.

## 2. The subagents

Start five read-only subagents in parallel, in one message, one per angle. Give each one the shared prompt with its angle's name and paragraph, the intent of the change, and the full diff, and nothing else. In a sprint session, the intent is the task file's goal; in any other session, it is the request.

The shared prompt:

```text
Cleanup review of a diff, <ANGLE> angle only. Intent of the change: <intent>.
You may read any file in the repository. Edit no file. Do not look for
correctness bugs.

<the angle's paragraph>

Return at most 5 findings, each with file, line, a one-line summary, the
proposed change, and its concrete cost. Reply "none" if clean. Under 250 words.
```

The angles:

- **ALTITUDE:** Check that each change fixes the root cause at the right depth, not a symptom. A special case layered on shared code suggests the fix is too shallow. Give the simpler, more general change.
- **SIMPLIFICATION:** Flag complexity the diff adds: redundant or derivable state, copied code with slight variation, deep nesting, and code with no reader. Check each export the diff adds for a reader.
- **EFFICIENCY:** Flag wasted work the diff adds: repeated computation or I/O, calls to a rate-limited service, extra process starts, and repeated scans in loops. Flag only a cost that is real at this project's size.
- **REUSE:** Flag new code that re-implements something the repository already has. Search the files beside each changed file and their test helpers. Give the existing helper to call.
- **VOCABULARY:** Read `docs/vocabulary.md` and "Code style" in `AGENTS.md`. Check three things on the diff's new and changed lines, and for the second, on the whole of each changed file. First: each concept name, in code and in prose, is the term `docs/vocabulary.md` defines; flag a different word for a defined concept, and a concept with no row. Second: a comment and its code use the same word for the same thing, whether the comment sits on the line, above the function, or elsewhere in the file. Third: each comment follows the comment rules under "Code style". Give the canonical term, the row to add, or the corrected comment.

## 3. The findings

Open the code each finding cites before acting on it, and drop a finding the code does not support. Route every other finding as "Review findings" in `AGENTS.md` says. For a vocabulary finding, the fix follows "Vocabulary" in `AGENTS.md`: write the canonical term, and define a new concept in `docs/vocabulary.md` on the same branch.

The cleanup review runs for one round: start no subagent again after the fixes, because the independent reviewer pass reads them. Then run the suites that cover the changed files, and commit.
