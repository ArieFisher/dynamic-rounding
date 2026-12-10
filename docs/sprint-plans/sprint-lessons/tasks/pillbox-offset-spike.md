---
id: pillbox-offset-spike
branch_prefix: docs
plan_version: 1
---

## Goal

A recorded verdict states whether the table pillbox view or the test page check is at fault when one run of the check presses section 2 and then section 25, and section 25's grid's table pillbox sits 23 pixels from its spot against a tolerance of 20 ([#1021](https://github.com/ArieFisher/dynamic-rounding/issues/1021)). The task writes no production code. `sprint.md` holds the design under "Table pillbox offset".

The verdict answers three questions:

1. After the press on section 2, does the table pillbox of section 25's grid sit off its spot in a real browser window the way a person sees it, and for how long?
2. Does the table pillbox view run its placement checks after the layout shift, and with what result?
3. Does the check read the spot the same way the table pillbox view computes it?

## Acceptance tests

- `docs/research/pillbox-offset-after-press.md` holds the verdict, its answer to each of the three questions, and how each answer was found, in 10 words or fewer per answer.
- The verdict names one fix: a change to the table pillbox view, or a change to the test page check. When it names the check, it states why a person sees no offset.
- The branch changes no file outside `docs/research/`.
