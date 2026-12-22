---
id: spot-timing
branch_prefix: feature
area: capture
plan_version: 1
---

## Goal

Each placement record holds `lastSpot`: the spot the table pillbox view computed at its last reposition of that table, stored beside the button at that reposition, in window coordinates, or null when the view never positioned the button. The capture-time `spot` stays. The capture file shows both. `CAPTURE_FORMAT` is 14, and the redaction shape lists `lastSpot` in its placement record, at `shapeVersion` 2.

`sprint.md`, "Spot timing comes first", holds the reason. Store the spot with no style read added to the scroll path.

## Acceptance tests

- A test positions a table pillbox, moves the table with no reposition, and reads the placement record: `lastSpot` holds the spot before the move, and `spot` holds the spot after it.
- A table whose button the view never positioned holds a null `lastSpot`.
- The same layout drawn as a native table and as a grid gives the same `lastSpot` (a comparison test).
- A redacted capture holds `lastSpot` in its subject's placement record, and the redaction tests hold the digest of the shape at version 2.
- The capture file's placement section shows `lastSpot` beside `spot`, and the format pins read 14.
- The placement record row of `docs/vocabulary.md`, the capture rule in `docs/design.md`, and the capture paragraph in `chrome-extension/README.md` state the two spots.
- `node chrome-extension/tests.js` passes, and `scripts/check-files.sh --staged` and `scripts/check-vocab.sh --staged` pass at each commit.
