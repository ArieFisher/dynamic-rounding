---
plan_version: 1
---

# Sprint: capture submit, the remaining tasks

## Intent

Finish the work of the capture-submit plan, `docs/sprint-plans/0905-capture-submit.md`, which this sprint supersedes for the tasks not yet built. That plan's sprints `placement-record` and `menu-submit` merged in ArieFisher/dynamic-rounding#909 and ArieFisher/dynamic-rounding#917. This sprint builds the two that remain, and the spot timing step that one of them needs:

- **Placement checks:** at feedback mode 2, a table pillbox the view drew in the wrong place, drew under another element, hid on a visible spot, or left behind, starts a redacted capture with no gesture.
- **Redacted seed:** a redacted capture holds the subject's markup, rebuilt from an allowlist with every text redacted, so a synthetic regression fixture can be built from it.

The requirements of the earlier plan's Context section still hold: no page content leaves the browser, nothing a page writes reaches the agent that reads captures as an instruction, a submit is unobtrusive, and submits stay off on every machine without the local configuration file.

## Out of this sprint

- **The inbox upload.** The service worker still ends each pull in one debug row. The upload waits for the upload hand check in section 8 of the earlier plan, which the product manager runs by hand in Chrome; a sprint session cannot run it. Decided 2026-12-04. Once the check passes, a replan adds the upload as a task.
- Everything in section 7 of the earlier plan: the inbox side, a fix for placement, a check for a table the extension did not register, uncaught exceptions, and a relay service.

## Decisions

The product manager's choices on 2026-12-04, closing open questions 2 to 5 of the earlier plan:

- **Placement checks run at every feedback mode.** The content script never reads the mode, so it runs the checks and publishes a placement fault at mode 0 too, and the service worker drops the message below mode 2. Rejected: gating the checks on the mode, which needs a request route from the content script to the service worker that the event bus lacks, and one message per page load for every user.
- **Every digit redacts to `1`.** Rejected: keeping `0`, which shows where zeros sit and restores neither month names nor currency codes.
- **No submit from the "Save capture" button.** The menu submit covers the manual case with one gesture.
- **A submit shows nothing to the user.** A failed pull shows only in the service worker's log buffer.

## Design

The earlier plan's sections 3.2 (redaction by construction), 3.5 (the service worker pulls), and 3.7 (menu submit and placement checks) hold the design. This section holds what the code that merged since then changes.

### Spot timing comes first

The placement record reads the spot at capture time, and the drawn box at the last reposition. A table that moves between the two shows a gap that is either a defect or a reposition not yet run, and the record holds no value that tells which. The view stores the spot it computed at each reposition beside the button, and the placement record carries it as `lastSpot`. The `spot-mismatch` check compares the drawn box against `lastSpot`, so both values come from one moment. The capture-time `spot` stays, as a second reading that shows whether the table moved since the last reposition.

It is its own task because the placement record is the interface the checks read, and it changes the capture format and the redaction shape on its own.

### One pull, two triggers

The service worker's pull and the content script's `request:redactedCapture` responder serve both triggers. The request payload, empty today, gains the subject's place in the registry and the fault code; with no place, the responder reads the last right-click, as today. Rejected: a second request topic for the automatic trigger, which would be a second path to the same capture.

The place in the registry names a table at the moment the content script publishes the fault. When the registry changes before the request arrives, the capture can name another table. The fault code in the redacted capture shows the trigger, and a later capture of a recurring fault holds the right table. Rejected: a stable table identifier across contexts, which no other topic needs.

### The seed reads the lists the extension already holds

The seed walk reads its tag names from the redaction shape's element record, and the vendor grid classes from the detection settings, so the seed adds no second list of either.

## Simplicity

Counts are estimates from reading the code at `main` 5852afc, not measured.

1. **Size.** The code grows. Spot timing: about 5 code lines in the table pillbox view, 2 in the redaction shape, 3 in the capture renderer, and the format bump; the requirement is a placement record whose spot and drawn box hold one moment. Placement checks: about 70 code lines and 15 comment lines in the view, 1 topic in the event bus, about 10 code lines each in the service worker and the content script, and 3 in the redaction shape; the requirement is the automatic submit. Redacted seed: about 60 code lines and 10 comment lines in the redaction file; the requirement is a fixture rebuilt from a redacted capture. Each task adds tests, about 30, 150, and 80 lines. Nothing comes out.
2. **Duplicates.** The placement checks read `computeTablePillboxPlacement` and the placement record, never a second computation of the spot. The automatic trigger widens `pullRedactedCapture` and the existing responder instead of adding a second pull (Design, "One pull, two triggers"). The seed walk reads the element record's tag list and the detection settings' vendor grid classes (Design). No duplicated code sits on the path, so no `refactor/` task goes first.
3. **Removals.** The `left-behind` check stays: the table observer watches the document, and a table removed inside a shadow root never reaches `teardownTableEntry`, so its button stays in the page (read from the code, not reproduced). The capture-time `spot` stays beside `lastSpot`: without it, a table that moved since the last reposition shows no gap. The redacted seed can come out and leave placement faults covered; it stays for a table the extension did not register, where markup is the evidence, and it is its own task so the other two ship without it.
4. **Orphans.** None. The capture renderer and the `spot-mismatch` check read `lastSpot`; the service worker reads the placement fault; the redaction shape lists the seed, the trigger, and the code.
5. **Bounds.**

   | Bound | Value | Reason | At the cap |
   | --- | --- | --- | --- |
   | Placement checks per table per page | 20 | A page that redraws in a loop cannot run checks without end. | No further check for that table. |
   | Placement fault messages | One per table and code per page | One capture shows a fault; a second adds nothing. | Not published. |
   | Check delay | The settle delay, `settleDelayMs` | One value for every wait on a burst of page changes. | — |
   | Redacted capture answers per page | 10, existing | Shared by both triggers. | The responder answers null; the service worker writes its debug row. |
   | Elements in a redacted seed | 2,000 | The same estimate as the cells of a redacted capture. | The seed is null with the reason. |
   | Characters in a redacted capture | 500,000, existing | One upload stays under one megabyte encoded. | The seed drops first, then the cells; each records its absence. |

6. **Current behavior.** Read on `main` at 5852afc for this plan: the placement record holds `spot` and `drawnBox` and no `lastSpot`; `CAPTURE_FORMAT` is 13 and the redaction shape's `shapeVersion` is 1; `request:redactedCapture` takes an empty payload and the responder reads the last right-click; the service worker's pull ends in a debug row; no placement check and no seed exist. The extension suite passes: 5,897 passing, 0 failing.
