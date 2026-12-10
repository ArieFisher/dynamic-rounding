---
id: first-pillbox-check
branch_prefix: fix
plan_version: 1
---

## Goal

The test page check finds a table's table pillbox wherever it stands in the page's list of table pillboxes, the first one included. Today the check looks the table pillbox up by its position in that list, counted from zero, and waits until the position counts as found; the wait treats a zero as not found, so the table that owns the first table pillbox on the page fails with "no table pillbox at its top-right corner" after 5 seconds, even when its table pillbox sits at the corner.

The change is the check script alone. No section of the manual test page that holds expected values owns the first table pillbox today, so the check's results on the manual test page do not change.

## Acceptance tests

- The session copies the manual test page into its scratch folder, adds an expected-value comment to section 1, whose table owns the first table pillbox on the page, and runs the check, before and after the change, with its page folder and page file pointed at the copy: the table fails with "no table pillbox" on `main` and passes with the change. The pull request's `## Tested` states both results.
- `node scripts/check-test-page.js 44` passes, as on `main`.
- `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
