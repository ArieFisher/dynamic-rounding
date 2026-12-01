# Sprint Stack Run Log: One fake page for the pillbox tests, and the sidebar's test gaps

Plan: docs/sprint-plans/test-setup-and-sidebar-gaps.md
JSON: docs/sprint-plans/test-setup-and-sidebar-gaps.json
Base branch: main

## Run 1 — 2026-12-01

The product manager asked the run to stop once the first two pull requests open, without waiting for their merge. `one-fake-element` depends on both and the plan's `after-merge` policy holds it until they merge, so it is Deferred.

Models: developer and test-writer on Sonnet; every review on Opus.

Baseline: a full `measure` of `main` at 4f83001.
Baseline result: 2,678 planted bugs in 5,059 seconds with 3 workers (other runs shared the machine); 1,800 caught by assertions, 270 by a crash, 3 by a timeout, 594 not caught, 11 invalid.

### Completed
- **sidebar-gap-tests** — `fix/sidebar-gap-tests` → PR #871.
  - Developer: widened the sidebar's fake element (attributes, children, box size) and added harness hooks; added "fake element" to the vocabulary.
  - Test-writer: gap tests by area over three measure rounds. Measured at `main`: 96 not caught. At the head: 6 not caught, each an equivalent change listed in the pull request.
  - Reviewer: APPROVE (after 0 retries), with six trivial findings fixed in three `refactor(tests)` commits and approved on re-review. One fix had first lost a planted bug; the replacement test checks what the status line shows and catches it again.
  - Tests: extension suite 5,005 passed (4,568 on `main`); full test command and gate pass; `prove` against the last measurement: 263 caught planted bugs still caught.
  - Follow-up: #872 (fold the older answer and child-recording helpers into the widened fake element).
  - FYI: the reviewer noted that the flash and drag-release tests also count listeners, which a user cannot see; the behavior checks beside them cover the same planted bugs.
- **pillbox-shared-fake-page** — `refactor/pillbox-shared-fake-page` → PR #873.
  - Developer: the shared fake page records the body's children and hands them to its callback; the 10 copies call it. The pillbox piece shrank by 428 lines.
  - Test-writer: no new tests (out of scope). Verified the per-assertion record matches `main` exactly: 4,568 assertions, same names, order, and results.
  - Reviewer: APPROVE (after 0 retries), with three trivial findings fixed in one `chore(tests)` commit.
  - Tests: extension suite 4,568 passed; full test command and gate pass; `prove` against the baseline: all 2,073 caught planted bugs still caught.
  - Deviation: the third criterion holds for the pillbox fake page. Five other replacements of `document.createElement` remain in the pillbox piece, capturing the highlight stylesheet and the range pulse overlay; the plan's count of 10 copies did not include them. The pull request states this.

### Deferred
- **one-fake-element** — waits on the merge of #871 and #873 (`after-merge`).

### Follow-up issues
- #872 — fold the sidebar harness's older answer and child-recording helpers into the widened fake element.

### Summary
Completed 2 (PRs #871, #873), Blocked 0, Deferred 1, no spike. The run stopped after the two pull requests opened, as the product manager asked.

The product manager asked for the run log's pull request to open after `one-fake-element` runs, so the next run adds to this branch and opens it then.
