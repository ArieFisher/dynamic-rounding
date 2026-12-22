---
id: placement-checks
branch_prefix: feature
depends_on: [spot-timing]
area: capture
plan_version: 1
---

## Goal

The table pillbox view runs four placement checks for each table once each burst of positioning settles, after the settle delay (`settleDelayMs`). A failed check publishes one placement fault, a state-change topic on the `extension-pages` route that holds the fault code and the table's place in the registry, nothing else. At feedback mode 2 the service worker answers a placement fault with the same pull as the menu submit, through `request:redactedCapture`, whose payload now carries the place and the code; below mode 2 it drops the message. The redaction shape lists the trigger (`menu` or the fault code) at a new `shapeVersion`. Until the inbox upload is built, the pull ends in the service worker's debug row, as the menu submit's does.

| Code | Fails when |
| --- | --- |
| `spot-mismatch` | The button shows, and the centre of its drawn dot sits more than 2 pixels from `lastSpot`. |
| `covered` | The button shows inside the window, and the element at the dot's centre is neither the button nor a part of it. |
| `hidden-on-visible-spot` | The clip walk hid the button, the spot sits inside the window, and the element at the spot is the table or a part of it. |
| `left-behind` | A button remains in the page for a table that is no longer in the page. |

`sprint.md`, "One pull, two triggers" and "Decisions", holds the design. A check changes nothing on the page. The element-at-a-point read is valid inside the window alone; skip it elsewhere. Constants in the view: `PLACEMENT_CHECK_TOLERANCE_PX` (2) and `PLACEMENT_CHECKS_PER_TABLE` (20).

## Acceptance tests

- Each code has one layout that fails its check and one that passes, on a native table and on a grid.
- At feedback mode 0 and mode 1, a placement fault starts no request, shown by a test whose request stand-in fails on any call.
- At mode 2, a placement fault starts one request whose payload holds the table's place and the code, and the redacted capture's subject is that table, not the table under the last right-click.
- A menu submit's request holds no place, and its redacted capture holds the table under the last right-click and the trigger `menu`.
- One table publishes at most one placement fault per code per page, and no check runs past 20 checks for that table.
- A scroll adds one settle wait for the checks and no other work.
- The placement fault topic is on the topic list with the `state-change` family and the `extension-pages` route.
- `docs/vocabulary.md` holds rows for placement check and placement fault; the "Feedback mode" section of `docs/design.md` states each rule with its reason; the manual test page holds a section for each check that can fail on a static page, or the pull request states which cannot.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
