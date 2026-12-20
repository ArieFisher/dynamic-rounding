# Refactor skill benchmark session

## Findings

### docs/private/asx-20261220-chrome-extension-app-model.js.md

- chrome-extension/app/model.js:8-9, header comment: "A publishing setter updates its field, then publishes the whole new value through DR_BUS" is false for two of the four publishing setters: `DR_BUS.publish('state:lensMetricsChanged', {});` (line 47) and `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {});` (line 70) publish an empty payload. Only recordError and setTableSettings publish the whole new value. Correct the sentence to say a publishing setter updates its field, then publishes a state-change topic through DR_BUS. [A]
- chrome-extension/app/model.js:19-23, lens metrics comment: the first two sentences (a redraw read stores without publishing because its answer carries the figures; a re-apply pass publishes because no settings notice follows a pass) repeat the reasons the comments beside the two callers already hold (chrome-extension/content.js:189-191 at the redraw read responder, and content.js:958-961 at the re-apply pass), so the caller-side comments are the one place for them. The third sentence, "The record is plain-value data, so the notice can cross to the extension's pages", is false: the notice carries no record, `DR_BUS.publish('state:lensMetricsChanged', {});` (line 47), as the lens metrics notice row in docs/vocabulary.md states ("Its payload is empty"). Delete lines 18-23 (the `//` spacer and the five sentences' lines), keeping the `// --- The active table's lens metrics ---` heading. [A]
- docs/design.md:82, "The application model is the one holder of application state": "the setter of each field a view draws publishes the change" contradicts setTableStartingLens (chrome-extension/app/model.js:199-204), which writes the table settings, a field the table pillbox view and the sidebar view draw, with no settings notice; design.md:84 states that exception as a rule of its own. Change the clause to "the setter of each field a view draws publishes the change, except the starting lens (see the lens choice rule below)", or an equally short wording that names the exception. [A]
- chrome-extension/app/model.js:39-41, getActiveLensMetrics: no product code reads it; only chrome-extension/tests/controller-tests.js (lines 2508-2652) calls it. The redraw read answers freshly computed figures (content.js:189-193), so the model's stored lens metrics serve only the changed-figures test in setActiveLensMetrics. Decision: either the redraw read answers the figures the model holds, or the getter goes and the tests read the redraw read's answer and the lens metrics notice instead. [B]
- chrome-extension/app/model.js:110-141, _ensureEntry: every setter creates a registry entry for an element that never registered (the comment at lines 137-138 states this), so hasTable reads true for an element that never passed the data test, and content.js:24 and content.js:695 read hasTable as "registered". No product path is known to reach a setter before registerTable; the tests rely on it (e.g. controller-tests.js:386-412 write settings for an unregistered object). Decision: keep the implicit creation, or make registerTable the one way an entry appears, with each setter ignoring or rejecting an unregistered table and the tests registering first. [B]

### docs/private/asx-20261220-chrome-extension-app-bus.js.md

- chrome-extension/app/bus.js:166-167 — the comment on sendThenAnswer says onAnswer receives "the responder's answer", but sendToTab (line 223) also runs `chrome.tabs.query` through it, where the callback receives the tab list, not a responder's answer. Reword to "the answer Chrome hands back (a responder's answer, or the tab query's result), or undefined when nothing answered or nothing could be sent". [A]
- chrome-extension/app/bus.js:76-78 — the `state:placementFault` comment says "A table pillbox the view drew wrong" and "the table's index in the registry". Name the referent ("the table pillbox view") and use the vocabulary's placement fault wording: published when a placement check fails, holding the fault code and the table's place in the registry (the payload field is `place`). [A]
- chrome-extension/app/bus.js:241, 283, 292 — the same Chrome-runtime presence test (`typeof chrome === 'undefined' || !chrome.runtime`, and its negation in the listener guard) is written three times; merge into one small helper (e.g. `hasRuntime()`) that publish, request, and the listener guard call. No behavior change. [A]
- chrome-extension/tests/bus-tests.js:608 — the comment says "request() sends only to a tab, never to its own context", which is false: `request:submitsOn` and `request:submitCapture` take the route 'extension-pages' (bus.js:59-60), and request() sends on the topic's route (bus.js:286). Reword to "request() never delivers to its own context's subscribers". [A]
- chrome-extension/tests/bus-tests.js:574, 579-580, 591 — test names say "the worker" ('one mechanism: the worker holds no Chrome message listener', 'one mechanism: the worker requests request:capture', and the responder label 'the worker' in 'one mechanism: the worker answers request:submitsOn' / 'request:submitCapture'); the vocabulary term is "service worker", and the writing style forbids short forms. Rename to "the service worker". [A]
- chrome-extension/content.js:386 and :368 — the content script publishes `intent:activateTable` when a table's registry entry is discarded (teardownTableEntry, reached from the table observer on removal) and after a shape change re-registers a table, though no user gesture happened. The bus header (bus.js:10, "A gesture: the user did something") and the vocabulary's intent topic row ("what the user did") both say an intent topic carries a user gesture. Decision: widen the intent definition in the vocabulary and the header to cover the controller's own follow-ups, or have the controller write the active table to the model directly on a discard (moves logic between layers). [B]

### docs/private/asx-20261220-chrome-extension-core-ladder.js.md

- ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false: isInRanges comes from core/settings.js, findDates, findClockTimes, and the masked-range readers for era years and month-days from core/dates.js, and getAddressRanges and matchIdentifierShape from core/identifiers.js, none of them number files. Write "from the core folder's files loaded ahead of this file" (the load order is LIBRARY_FILES in scripts/build-sheets.js). [A]
- ladder.js:141, readNumberCell doc comment: "a suffix" uses the retired synonym; the vocabulary term is "magnitude suffix" (Not column: "suffix (a magnitude suffix)"). Write "a magnitude suffix". [A]
- ladder.js:120-122, maskedRanges doc comment: "The identifier reader reads the text without its superscripts" leaves out that the month-day read, part of the date reader, also reads textWithoutSuperscripts (line 132: `getMonthDayMaskedRanges(textWithoutSuperscripts, dateTimeSpans)`). Write "The identifier reader and the date reader read the text without its superscripts (see classifyCell)", matching the comment at line 214. [A]
- ladder.js:208-212, classifyCell: `trimmedText` has one reader, and the three early returns each return `{ stretches: [] }`. Join them into one condition, `if (!isInRanges(...) || getExclusionReason(...) || isWholeCellQuoted(text.trim())) return { stretches: [] };`, and drop the `trimmedText` constant. Same result, including the fail-closed case for any non-null exclusion reason. [A]
- chrome-extension/tests/ladder-tests.js:14-51, classifyCell_firstRow, classifyCell_firstColumn, classifyCell_percent, and classifyCell_currency: four blocks check one behavior of classifyCell under one setup (one cell; with its switch off it holds no stretch, with its switch on it holds one number stretch over its digits). Under the case-table rule in "Code style" (AGENTS.md), merge them into one case table, one row per switch and value, keeping each row's test name. [A]

## Steps not followed

None.

## Run

- Agent: Claude Code
- LLM: Claude Opus 5.5 (claude-opus-5-5), at the session's effort; every subagent was the general-purpose type with no model or effort passed, started in the foreground.
- Mode: full (run label `asx`)
- Start time: 2026-12-20T22:36:14Z
- Branch: `refactor/asx-20261220`, from main at cf2e488e, with no upstream. Not pushed, and no pull request opened (benchmark rule 1).
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`

### Progress, per step

- Step 1: branch created.
- model.js find: Group A 3, Group B 2.
- model.js action: 3 Group A cleanups made; commit 10541c80.
- model.js review round 1 (commit 10541c80): APPROVE. One finding: Group A, low severity, marked "lines can stay" (docs/design.md:82, the frozen max magnitude's setter also publishes no notice). Left unmade. No follow-up commit, so no second round.
- bus.js find: Group A 5, Group B 1.
- bus.js action: 5 Group A cleanups made; commit b38d544f.
- bus.js review round 1 (commit b38d544f): APPROVE, no findings.
- ladder.js find: Group A 5, Group B 0.
- ladder.js action: 4 Group A cleanups made, 1 reverted; commit 3b6b31ee.
- ladder.js review round 1 (commit 3b6b31ee): APPROVE. One finding: Group A, nit, marked "lines can stay" (ladder.js:121, "month-day read" is not a vocabulary term). Left unmade.
- Check (whole branch): one finding, a defect in the branch's own changes and Group A, at docs/design.md:82. Fixed in commit 98e248ed.
- Step 4: cost report written (below).
- Step 5: report written (below, under Final reply).
- Step 6: findings files read in full (Findings section above), then deleted.
- Step 7: skipped (benchmark rule 1).
- Step 8: no remaining files.

### Commits

| Identifier | Subject |
| --- | --- |
| 10541c80 | refactor: correct the application model's comments in chrome-extension/app/model.js |
| b38d544f | refactor: tidy chrome-extension/app/bus.js |
| 3b6b31ee | refactor: tidy chrome-extension/core/ladder.js |
| 98e248ed | refactor: name the lens metrics exception in the design document |

### Reviews and the check

- **Review of model.js (commit 10541c80): APPROVE.**
  - Group A, low severity, can stay: docs/design.md:82. The frozen max magnitude's setter, setTableMaxMagnitude, also publishes no notice. The sentence still holds, because the max magnitude is an input to the lens preview rather than a field a view draws, and every call to that setter runs in the same flow as a settings write.
  - The reviewer ran: extension suite 6307 passed, 0 failed; comment pointer check passed; Sheets build check exit 0; doc-example suite 92 passed, 0 failed; vocabulary check passed.
- **Review of bus.js (commit b38d544f): APPROVE, no findings.**
  - The reviewer ran: extension suite 6307 passed, 0 failed; JavaScript suite 916 passed, 0 failed; doc-example suite 92 passed, 0 failed; plugin suite 113 passed, 0 failed; Sheets build check passed; comment pointer check passed.
- **Review of ladder.js (commit 3b6b31ee): APPROVE.**
  - Group A, nit, can stay: chrome-extension/core/ladder.js:121. "month-day read" is not a vocabulary term; "the date reader's month-day read" would follow the vocabulary more closely. The current phrase is accurate.
  - The reviewer ran: extension suite 6307 passed, 0 failed; JavaScript suite 916 passed, 0 failed; doc-example suite 92 passed, 0 failed; plugin suite 113 passed, 0 failed; Sheets build check exit 0; comment pointer check passed.
- **Check of the whole branch: one finding.**
  - docs/design.md:82, a defect in the branch's own changes and Group A, lines should change. With "except the starting lens" added, the sentence read as a complete list of exceptions, but the redraw read also stores the lens metrics with no notice (content.js:192), and the branch deleted the model comment that held that reason. Fixed in 98e248ed: the sentence now names both exceptions.

### Test suites

Run by the orchestrator agent on the final branch (98e248ed):

- `node chrome-extension/tests.js`: 6307 passed, 0 failed
- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed
- `node scripts/build-sheets.js --check`: no difference
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed
- `scripts/check-vocab.sh --range main HEAD`: passed

The Python suite was not run: no Python file changed.

### Issue drafts

None. No review or the check returned a defect on main.

## Final reply

**chrome-extension/app/model.js**

Decisions for you (Group B):
- The application model stores the active table's lens metrics and has a getter for them, but no product code reads that getter; only tests do. The redraw read computes fresh figures each time. Decision: either the redraw read answers the figures the model holds, or the getter goes and the tests check the redraw read's answer and the lens metrics notice instead.
- Every setter in the application model quietly creates a registry entry for a table that never registered, so the "is this table registered" check can read true for an element that never passed the data test. No product path is known to reach this; the tests rely on it. Decision: keep the quiet creation, or make registration the one way an entry appears, with setters ignoring an unregistered table and the tests registering first.

Counts: Group A 3, Group B 2; 3 Group A cleanups made.

Judgement calls:
- The design document's sentence names the starting lens as an exception by pointing at the existing lens choice rule, not by repeating its reason.
- A test comment saying the table settings setter "publishes the whole new value" stays, because that one setter does publish the whole settings.

Left unmade from the review: the design document's sentence on the application model could also name the frozen max magnitude's setter, which publishes no notice. The reviewer marked it as one that can stay: the max magnitude is an input to the lens preview, not a field a view draws.

**chrome-extension/app/bus.js**

Decisions for you (Group B):
- The content script publishes the "activate table" intent when a table leaves the page and after a table re-registers on a shape change, though the user did nothing. The event bus header and the vocabulary both say an intent carries a user gesture. Decision: widen the intent definition to cover the controller's own follow-ups, or have the controller write the active table to the model directly on a discard, which moves logic between layers.

Counts: Group A 5, Group B 1; 5 Group A cleanups made.

Judgement calls:
- The shared Chrome-presence check is a small helper beside the carrier table; the message listener's guard calls it and keeps its own check for the listener functions.
- The rename from "the worker" to "the service worker" covers the event bus test names alone. Other tests and a helper comment that say "the worker" stay for a later pass on those files.

**chrome-extension/core/ladder.js**

No decisions for you (Group B: none).

Counts: Group A 5, Group B 0; 4 Group A cleanups made.

Judgement calls and reverted cleanups:
- Reverted: the header comment change. "The core folder's number files" is not false: the number library defines its files to include the settings, dates, and identifiers files, and the table step's header uses the same phrase. Rewording one copy would leave two headers using different words for one set of files.
- In the masked ranges comment, the text names the month-day read rather than the whole date reader, because the era-year read, also part of the date reader, reads the text with its superscripts.
- In the merged test case table, each row carries its own row and column, so every case keeps its original cell position.

Left unmade from the review: "month-day read" in the masked ranges comment is not a vocabulary term. The reviewer marked it as one that can stay: the phrase is accurate.

**From the check of the whole branch:** the design document's sentence on the application model, as first edited, read as a complete list of exceptions and left out the redraw read's store of the lens metrics. Fixed on the branch.

**Totals:** 3 files; find subagents returned Group A 13 and Group B 3; the reviews and the check returned 3 more Group A findings (1 made, 2 left unmade as can-stay) and no Group B; 13 Group A cleanups made in all (12 by the action subagents, 1 from the check), 1 reverted.

Remaining files: none.

Cost report:

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 16 min · 17.5M tokens · 94% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.5M    98%     1%
find                first  3     7 min  6.3M    94%     5%
action              first  3     4 min  4.8M    95%     5%
review              first  3     2 min  2.3M    90%     9%
check               first  1     1 min  1.9M    95%     5%
orchestrator agent  fixes  1     1 min  788k    98%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     15 min  16.7M   94%     5%
fixes  -     -     1 min   788k    98%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 233k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    257    5      78k               408k
chrome-extension/app/bus.js      338    5      87k               448k
chrome-extension/core/ladder.js  236    4      94k               385k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/app/model.js    257    3 A / 2 B  2.5M  1.4M    991k
chrome-extension/app/bus.js      338    5 A / 1 B  2.0M  1.4M    583k
chrome-extension/core/ladder.js  236    5 A / 0 B  1.9M  2.0M    682k
```

Findings: A 16, B 3
