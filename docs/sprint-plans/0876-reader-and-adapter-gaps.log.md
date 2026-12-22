# Sprint Stack Run Log: The test gaps in the date reader, the table adapters, and the identifier reader

Plan: docs/sprint-plans/0876-reader-and-adapter-gaps.md
JSON: docs/sprint-plans/0876-reader-and-adapter-gaps.json
Base branch: main

## Run 1 — 2026-12-01 to 2026-12-02

The plan pull request (#876) and the hand-off pull request (#878) merged first. Neither touched a package, so no version bump followed. The date and identifier sprints ran side by side from `main` at d986532. The adapter sprint waited for `refactor/one-fake-element` (#879, previous plan) to merge, and branched from `main` at 72db7a4, after the version bump that followed #879.

Models: test-writer on Sonnet; every review on Opus. The date and identifier sprints add tests only, so the run gave the developer step's work to the test-writer. The adapter sprint's helper change and its tests came from one Sonnet agent, helper commit first, as the plan's dev notes ask.

Baselines:
- Date and identifier readers: `measure --files` on both files at d986532: 435 planted bugs in 762 seconds with 3 workers; 87 not caught in the date reader, 50 in the identifier reader.
- Full suite, the proof base for the adapter sprint: `measure` at 72db7a4: 2,678 planted bugs in 3,789 seconds with 3 workers; 1,998 caught by assertions, 269 by a crash, 2 by a timeout, 398 not caught, 11 invalid. 58 of the not-caught planted bugs are in the table adapters.

### Completed
- **identifier-reader-gap-tests** — `fix/identifier-reader-gap-tests` → PR #882, merged.
  - Test-writer: case tables in the number test piece, each sending a cell's text and checking its written text, alone in a cell and among words.
  - Reviewer: BLOCK, then APPROVE (after 1 retry). The first attempt listed 26 planted bugs as equivalent; 12 change a cell's written text. Three rows catch them: a lone digit group before an IPv4 address, an IPv6 address after a minus sign (the planted bug adds a hyphen to the hex class), and a phone number after a lone digit group. The retry also removed a table that called the reader's entry points directly, gathered the identifier rows under one heading, and fixed four names and headings.
  - Measured at the head: 139 planted bugs; 112 caught by assertions, 11 by a crash, 16 not caught, each listed in the pull request with its reason.
  - Tests: extension suite 5,276 passed (5,005 on `main`); full test command and gate pass.
  - Follow-up: #883 (an IPv6 address with two or more groups after "::" rounds its last groups), #884 (a port after an IP address rounds).
  - FYI: the plan's IPv6 dev note says the planted bugs remove "0" from the hex class; they turn `0-9` into `-9`, which adds a hyphen. The plan's scope names IPv4 octet 256; no planted bug needs it.
- **date-reader-gap-tests** — `fix/date-reader-gap-tests` → PR #885, merged.
  - Test-writer: case tables under the date and time sections for era-marked years, month names, date shapes, clock times, and ISO date-times.
  - Reviewer: BLOCK, then APPROVE (after 1 retry). The first attempt listed planted bugs 283 and 290 as equivalent on the claim that a one-digit number never rounds; at a positive offset it does. A case table at offset 1 now catches both. The retry also split one mixed group into two case tables and fixed test names and headings.
  - Measured at the head: 296 planted bugs; 275 caught by assertions, 3 by a crash, 18 not caught, each listed in the pull request with its reason.
  - Tests: extension suite 5,169 passed; full test command and gate pass.
  - FYI: planted bug 242 counts as caught by a crash only through the time granularity "second", which the sidebar does not offer. Some expected strings hold how numbers round around a non-date, so a change to number rounding can break these date tests.
- **table-adapter-gap-tests** — `fix/table-adapter-gap-tests` → PR #890, merged.
  - Developer and test-writer: one box helper serves the fake element and the table page builder; the table page builder's elements answer `hasAttribute`, and a native cell carries span properties. Tests by area in the detection tests; every test a native table can express draws both kinds.
  - Reviewer: BLOCK, then APPROVE (after 1 retry). Three wording findings after APPROVE are fixed in one `chore(tests)` commit. The first attempt listed planted bug 225 as equivalent; a table section marked as a grid shows it in the shape fingerprint, which the sprint's own tests check. The retry added that case, removed a test built on an element no page holds (planted bugs 32 and 192 are listed with the reason that every page element holds a children list), gave the box edge rule one copy, and fixed comments, names, and headings.
  - Measured at the head: 226 planted bugs; 153 caught by assertions, 55 by a crash, 18 not caught, each listed in the pull request with its reason.
  - Tests: extension suite 5,566 passed (5,440 on `main`, and 5,440 after the helper commit alone); full test command and gate pass; `prove` against the full baseline: all 2,269 caught planted bugs still caught.
  - Deviation: `measure` and `prove` ran at edfb3a1. The `chore(tests)` commit after it changes one comment, one heading, and one test name, which no planted bug outcome reads.
  - FYI: the box-read count test checks a bound, not written text; it is the only test that catches planted bugs 56 and 58. Two scope items got no new written-text test: a native cell with an ARIA span and no HTML span (a test on `main` covers it), and a column longer than the cell budget (its one planted bug, 115, is equivalent).

### Plan adjustments
- The product manager authorized this session to merge pull requests on 2026-12-02. The run merged #882, #885, #879 (previous plan), and #881 (previous run log), one at a time, each after its version bump landed. `main` requires a branch to be up to date, so the run merged `main` into #885, #879, and #881 first.
- The container restarted while the adapter sprint ran its first `prove`. The branch and its head measurement survived; the run pushed the branch and ran `prove` again.

### Follow-up issues
- #883 — an IPv6 address with two or more groups after "::" rounds its last groups.
- #884 — a port after an IP address rounds.
- #889 — split a planted bug measurement or proof across several machines.

### Summary
Completed 3 (PRs #882, #885, #890, each merged), Blocked 0, Deferred 0, no spike. The plan's status is COMPLETED.
