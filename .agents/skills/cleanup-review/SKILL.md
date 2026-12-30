---
name: cleanup-review
version: 3
description: Run a cleanup review of a finished change before its pull request opens. Five read-only subagents each read the diff for one angle (altitude, simplification, efficiency, reuse, vocabulary), and the session then acts on their findings for one round. Use when the sprint-session skill or the user names this skill.
---

A cleanup review finds cleanups, never correctness bugs. The independent reviewer pass that "Review findings" in `docs/conventions/reviews-and-issues.md` requires finds those, and it runs after the cleanup review, so the reviewer reads the final code.

## 1. The diff

Commit the change first. The diff covers the merge base of `origin/main` and `HEAD` up to `HEAD`, with white space ignored (`git diff -w`) and generated files left out. When the diff is empty, end here and start no subagent.

The size of the diff sets the most findings each angle returns, `<LIMIT>` in the shared prompt: 5 for up to 300 added lines, 10 for up to 600, and 15 above that. The sizes are a starting guess.

## 2. The subagents

Start five read-only subagents in parallel, in one message, one per angle. Give each one the shared prompt with its angle's name and paragraph and the limit, the intent of the change, and the whole diff, and nothing else. In a sprint session, the intent is the task file's goal; in any other session, it is the request.

When the request, the task file, its sprint plan, or a skill one of them names limits which changes are allowed, add one line after the intent: `Changes allowed: <the limits, copied>. Propose no other change.` In a refactor pass, the limits are the conditions under "Categorize" in `.agents/skills/refactor/SKILL.md` and any other test edit the task file or its sprint plan allows.

The shared prompt:

```text
Cleanup review of a diff, <ANGLE> angle only. Intent of the change: <intent>.
You may read any file in the repository. Edit no file. Do not look for
correctness bugs.

<the angle's paragraph>

Return at most <LIMIT> findings, the most valuable first, each with file,
line, a one-line summary, the proposed change, and its concrete cost, in under
50 words. Reply "none" if clean.
```

The angles:

- **ALTITUDE:** Read the "Altitude" question under "Test a plan for simplicity" in `docs/conventions/plans.md`, and apply it to the diff.
- **SIMPLIFICATION:** Read the "Removals" and "Orphans" questions under "Test a plan for simplicity" in `docs/conventions/plans.md`, and apply them to the diff. Also flag deep nesting.
- **EFFICIENCY:** Read the "Efficiency and bounds" question under "Test a plan for simplicity" in `docs/conventions/plans.md`, and apply it to the diff.
- **REUSE:** Read the "Reuse and duplicates" question under "Test a plan for simplicity" in `docs/conventions/plans.md` and the "Tests" rule under "Code style" in `AGENTS.md`, and apply both to the diff.
- **VOCABULARY:** Read `docs/vocabulary.md` in full and "Code style" in `AGENTS.md`. Check three things on the diff's new and changed lines, and for the second, on the whole of each changed file. First: each concept name, in code and in prose, is the term `docs/vocabulary.md` defines; flag a different word for a defined concept, and a concept with no row. Second: a comment and its code use the same word for the same thing, whether the comment sits on the line, above the function, or elsewhere in the file. Third: each comment follows the comment rules under "Code style". Give the canonical term, the row to add, or the corrected comment.

## 3. The findings

Open the code each finding cites before acting on it, and drop a finding the code does not support. Route every other finding as "Review findings" in `docs/conventions/reviews-and-issues.md` says. A vocabulary finding's fix follows "Vocabulary" in `AGENTS.md`.

The cleanup review runs for one round: start no cleanup subagent again after the fixes, because the independent reviewer pass reads them. When a fix changed a file, run the suites that cover the changed files, and commit.
