---
id: named-month-punctuation-test-page
branch_prefix: docs
depends_on: [named-month-punctuation-surfaces]
plan_version: 2
---

## Goal

The manual test page holds one section of the punctuated named-month dates, as one native table and one grid, with tester's notes. A change that touches the page only, so a failed browser check stays apart from the code.

## Acceptance tests

- `docs/test-pages/test-tables-1.html` holds a section whose native table and grid hold the Intent's forms, with tester's notes written to "The manual test page" in `AGENTS.md`.
- The page check in a headless browser finds a table pillbox on both tables. When the session cannot run a headless browser, the pull request's `## Manual tests` lists the check and the session writes no `plan-change.md` for it.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
