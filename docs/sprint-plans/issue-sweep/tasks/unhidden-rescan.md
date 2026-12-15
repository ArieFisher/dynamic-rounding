---
id: unhidden-rescan
branch_prefix: fix
depends_on: [menu-data-tables-only]
plan_version: 1
---

## Goal

A table or grid under content the page hides from screen readers while a modal is open registers, with its table pillbox, once the page removes the mark ([#619](https://github.com/ArieFisher/dynamic-rounding/issues/619), path 2). This holds for a table found at the load-time scan, for a table added while the mark is on, and for a pending table whose re-test found the mark and dropped its watch. Native tables and grids behave alike. `sprint.md` holds the decision and the design under "Scan again when the hidden mark comes off".

The extension adds no second document-wide observer: the observer that watches for added nodes also watches the `aria-hidden` attribute, and when an element's `aria-hidden` changes from "true" to anything else, the content script runs the added-node pass over that element. An element that keeps the mark stays an accessibility artifact.

The pull request closes #619.

## Acceptance tests

- One case table in the extension suite, one row per case, each run on a native table and on a grid: a table under an ancestor marked `aria-hidden="true"` at load registers after the mark is removed; a table added under the marked ancestor registers after the mark is removed; a pending table dropped as an artifact registers after the mark is removed and its rows arrive; a table under an ancestor whose mark changes from "true" to "true" again, or that keeps the mark, stays unregistered.
- The manual test page holds a section with a native table and a grid under a container marked `aria-hidden="true"`, and a button outside it that removes the mark, with tester's notes written to "The manual test page" in `AGENTS.md`: before the press neither table has a table pillbox, and after it both do. The pull request's `## Manual tests` names the section, because the test page check checks at load alone.
- Section 16 of the manual test page, whose tables keep their mark, still shows no table pillbox; the pull request's `## Manual tests` names it.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
