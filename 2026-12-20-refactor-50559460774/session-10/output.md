## Findings

### docs/private/asx-20261220-chrome-extension-app-model.js.md

- chrome-extension/tests/controller-tests.js:252-253: the comment "so the registry stays authoritative rather than aspirational" uses "registry", which docs/vocabulary.md defines as the application model's list of tables; here it means the topic list (vocabulary topic row: "Every topic is recorded on one shared list"). Write "so the topic list stays the one list of topics". [A]
- chrome-extension/tests/controller-tests.js:271-272: the comment "closing and reopening the sidebar must pull the model's current snapshot" uses "snapshot", which docs/vocabulary.md defines as a plain-value copy of a table; the test pulls the active table (line 284 `DR_MODEL.getActiveTable(), reconnectTable`). Write "must pull the model's active table". [A]
- chrome-extension/tests/controller-tests.js:334: the test name "static scan (hardened): neither table-pillbox-view.js nor content.js assigns DR_MODEL's private field names directly" carries "(hardened)", the test's history rather than its input or result (AGENTS.md "Code style", Tests). Drop "(hardened)". [A]
- model.js:8-9: the header says "A publishing setter updates its field, then publishes the whole new value through DR_BUS"; false for two of the four publishing setters, which publish an empty payload: line 47 `DR_BUS.publish('state:lensMetricsChanged', {});` and line 70 `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {});`. Write "then publishes a state-change topic through DR_BUS". [A]
- model.js:22-23: "The record is plain-value data, so the notice can cross to the extension's pages." is false: the lens metrics notice carries no record, line 47 publishes `{}` (vocabulary lens metrics notice row: "Its payload is empty"). Delete the sentence. [A]
- model.js:17-21: the reasons for when the lens metrics notice publishes (a redraw read's answer already carries the figures; no settings notice follows a re-apply pass) are written in full here and again at both call sites, content.js:190-191 and content.js:957-960, where the caller chooses the `publishes` argument. Keep the reasons at the call sites and cut the model's comment to what the model does: it stores a copy, and publishes the lens metrics notice only when the caller asks and the figures changed. [A]
- model.js:184-185: "The one place the shipped defaults fill in on a write." is a fragment, and the fill happens in getTableSettings (line 196), which line 187 calls. Merge into the next sentence: "settings may hold only some keys: a key it leaves out keeps its stored value, or the shipped default when the table holds no settings." [A]
- chrome-extension/tests/controller-tests.js:179-181: the comment "and no topic falls outside the two families" is false: line 182 `const KNOWN_FAMILIES = ['intent', 'state-change', 'request'];` holds three, and the next comment ("The third family, request: ...") reads as a patch on it. Write "three families" and fold the request family's one-line meaning into the same comment. [A]
- model.js:35-37: sameLensMetrics is a one-line wrapper over a JSON comparison with one caller (line 44); inline it into setActiveLensMetrics. [A]
- model.js:110: `_ensureEntry` is the only underscore-prefixed name inside the closure (copyLensMetrics, copyErrorRow, sameLensMetrics carry none), and the closure already keeps it private; no file outside model.js names it. Rename it ensureEntry, in its six calls and in the comment at line 137. [A]
- model.js:219-235: getTableMaxMagnitude and getTableFingerprint differ only in the field name (`return entry ? entry.<field> : null`), as do setTableMaxMagnitude and setTableFingerprint. A private helper that reads one field of a table's entry, null when the table holds no entry, serves both getters; the exported names stay. [A]
- model.js:201-204: setTableStartingLens copies offsetTop and offsetOther out of `lens` one by one, though a lens is exactly that pair (vocabulary lens row) and the one caller, content.js:592, passes `{ offsetTop: offset, offsetOther: offset }`. `Object.assign({}, DR_DEFAULTS, lens)` gives the same settings. [A]
- model.js:39-49: getActiveLensMetrics has no reader in product code; only chrome-extension/tests/controller-tests.js reads it (lines 2509-2652). The stored figures serve only the change test in setActiveLensMetrics: the redraw read answers figures it computes itself (content.js:188-192), not the model's copy. The `publishes` flag also leaves the caller to choose whether a model write publishes, where docs/design.md:82 holds that "the setter of each field a view draws publishes the change". Choice: keep as is; have the redraw read answer the model's stored figures, so the model is the one source the sidebar draws; or drop the test-only getter and keep the field as the re-apply pass's memory for its change test. Recommendation: keep as is for now; the second path changes when the figures are computed, and the third removes the tests' view of the model's figures. [B]
- model.js:137-138: every setter creates a registry entry for a table registerTable never saw, so hasTable turns true for it and its fingerprint field holds null; content.js:333-336 then needs its special case "A table with no recorded fingerprint returns as a match". Letting registerTable alone create an entry, with each setter on an unregistered table doing nothing, removes that special case, but moves a rule between the model and the controller and may break tests that write to a table without registering it. Recommendation: make the change, after a check of which tests write to an unregistered table. [B]

### docs/private/asx-20261220-chrome-extension-app-bus.js.md

- bus.js:166-167, comment on `sendThenAnswer`: "One Chrome send. onAnswer ... receives the responder's answer" is false for its use at bus.js:223, which wraps `chrome.tabs.query`, a lookup whose callback value is the tab list, not a responder's answer. Reword: one Chrome call with a callback; onAnswer receives the callback's value, or undefined when the call throws. [A]
- bus.js:197-200, comment on `sendToTab`: "the service worker does, for the right-clicked tab" leaves out the capture pull, `DR_BUS.request('request:capture', withVersion, resolve, { tabId })` at background.js:76, whose tab is the right-clicked tab, the sidebar's bound tab, or a placement fault's sending tab. Reword: the service worker does, for a menu click's tab and a capture pull's tab. [A]
- bus.js:117-121, comment on `senderTabId`: names the sidebar as the one reader of the sending tab's tab ID ("The sidebar compares it with its bound tab's tab ID"), but the service worker reads `meta.tabId` too: background.js:177 and 181 refuse a submit request sent from a tab, and background.js:190-191 takes a placement fault's tab from it. Add the service worker's reads. [A]
- bus.js:76-78, comment on `state:placementFault`: "the view" for "the table pillbox view", and "the table's index in the registry" where the vocabulary's placement fault row and the payload field (`{ code, place }`, table-pillbox-view.js:302) say "the table's place in the registry". [A]
- bus.js:13-15, header's 'state-change' family: "the application model or a table on the page changed" does not cover `state:placementFault`, a failed placement check that table-pillbox-view.js:302 publishes; the vocabulary's "state-change topic" row has the same gap ("what changed in the application model or in a table on the page"). Widen both to include a failed placement check. [A]
- bus.js:33-35, header: "it loads after the core folder and the lib/ packages" restates manifest.json:22-43 order with no constraint behind it (the bus reads nothing from either). Keep only the constraint: it loads before app/model.js, because the application model publishes through the bus. [A]
- bus.js:275-277, comment on `request`: "undefined when nothing answered: no tab, no content script on it, or no responder registered" leaves out the two other undefined answers the code gives: a send that throws (bus.js:183) and a responder whose thenable fails (bus.js:324-325). Add them to the list. [A]
- bus.js:111-114, `subscribe`'s unsubscribe re-reads the map and guards `if (set)`, but the topic's Set exists once `subscribe` has run and no code deletes a map entry, so the guard never changes the result. Close over the Set: `const set = ...; set.add(handler); return function unsubscribe() { set.delete(handler); };`. [A]
- bus.js:241 and bus.js:283 (and the listener registration at bus.js:292): the check `typeof chrome === 'undefined' || !chrome.runtime` is written out twice in `publish` and `request`. Merge into one helper the three sites read. [A]
- chrome-extension/tests/bus-tests.js:608, comment above `noContextPublishesWhatItSubscribes`: "request() sends only to a tab, never to its own context" is false: `request:submitsOn` and `request:submitCapture` carry `route: ROUTE_EXTENSION_PAGES` (bus.js:59-60), and bus-tests.js:372 tests a request on that route. Reword: request() sends only on its topic's carrier, never to its own context. [A]
- chrome-extension/tests/bus-tests.js:570, test name "one mechanism: the sidebar runs no tab-in-front lookup of its own" is false: sidebar.js:43 calls `tabsApi.query({ active: true, currentWindow: true }, ...)` with `tabsApi` set to `chrome.tabs` (sidebar.js:116); the assertion only finds the literal `chrome.tabs.query`. Correct the name to what the assertion checks, or delete the assertion. [A]
- chrome-extension/tests/bus-tests.js:567, 571, and the case rows at 579-580: test names say "the worker"; the vocabulary term is "service worker". [A]
- bus.js:10-12 with content.js:368 and content.js:386: the header defines an intent as "A gesture: the user did something", and the vocabulary's "intent topic" row as "what the user did", but the controller publishes `intent:activateTable` to its own subscriber after a shape change (`change: 'switched'`) and after a discard (`change: 'discarded'`), neither of them a user gesture. Choice: the controller calls the activate handler directly for those two cases (moves a path off the bus), or the header and the vocabulary row widen the intent family to cover a controller's own follow-up action. Recommend the direct call: the intent family then holds gestures alone. [B]
- bus.js:216-227, `sendToTab`'s tab-in-front fallback: every service worker send passes a tab ID (background.js:76, 223), and the sidebar passes its bound tab's ID, which is null only before its own tab lookup answers or when that lookup found no tab (sidebar.js:41-51), the case in which the bus's identical lookup finds none too. Removing the fallback makes a tab-routed send with no tab ID answer undefined (a request) or throw (a publish), removes a branch and the tests at bus-tests.js:170-176 and 357-360, and changes one failure path: a sidebar apply made in the moment before the sidebar's tab lookup answers would unbind instead of reaching the tab in front. [B]
- bus.js:308-313, the responder's depth guard: a cycle from one responder to another crosses Chrome messaging, which calls a listener after the sending call returns and never in the sending frame, so the depth counter cannot grow through it in the browser; only the test sandbox's synchronous `fire` (bus-tests.js:483-505) reaches the guard. Guess from reading the code, not checked against Chrome's documentation. Choice: remove the guard, its comment, and the test `busDepthGuardCoversResponders`, or keep them. [B]

### docs/private/asx-20261220-chrome-extension-core-ladder.js.md

- chrome-extension/core/ladder.js:141 (comment on readNumberCell): "a suffix" uses the retired synonym in the Not column of "magnitude suffix"; write "a magnitude suffix". [A]
- chrome-extension/core/ladder.js:61-85 and 89-114 (heldRanges, isInHeldRange, isHeld, "held range: a markup range or an address"): "held range" is a concept with no row in docs/vocabulary.md, and "held" for a value that stays as written sits close to the retired "held cell" (now "intact cell"). Either add a vocabulary row for the ranges whose every date and time stays as written (markup ranges and addresses), or rename the parameter and field in existing terms. A vocabulary row or a rename of the stretch-level field is a naming choice for the product manager. [B]
- chrome-extension/core/ladder.js:208,212 (classifyCell): `trimmedText` has one reader; pass `text.trim()` to isWholeCellQuoted and drop the variable. [A]
- chrome-extension/core/ladder.js:229-231 and 143-148 (classifyCell, readNumberCell): the two reasons to skip the whole-cell shapes sit in two places, a ternary in classifyCell for a cell holding a date or time and an early return in readNumberCell for a cell with a superscript, and both branches call extractNumbersInText(text). Pass whether the cell holds a date or time into readNumberCell and return extractNumbersInText(text) from one guard, so readNumberCell holds every case in which no whole-cell shape is tested; update its doc comment ("a cell that holds no date or time") to match. [A]
- chrome-extension/tests/ladder-tests.js:549-571 (bracketedNumberHoldsANegativeNumberStretch, plainNumberKeepsItsSign, bracketedWholeLinkStaysUnchanged, bracketedQuotedCellStaysUnchanged): four one-assertion blocks check one behavior of classifyCell under one setup (bracketOpts); merge them into one case table of [text, markup ranges, expected stretches] under the existing group heading, per the test rule under "Code style" in AGENTS.md. [A]

### Review and check files

- docs/private/asx-20261220-chrome-extension-app-model.js.review.md: Round 1, no findings.
- docs/private/asx-20261220-chrome-extension-app-bus.js.review.md: Round 1, no findings.
- docs/private/asx-20261220-chrome-extension-core-ladder.js.review.md: Round 1, no findings.
- docs/private/asx-20261220-check.review.md:
  - 1. The request comment's "no waiting period" is now false for one case it lists. Location: `chrome-extension/app/bus.js`, the comment above `function request(topic, payload, callback, opts)`. Kind: a defect in the branch's own changes. Mark: none. (The branch added "a send that throws, or a responder's thenable that fails" to the cases in which the callback receives undefined; the unchanged next sentence "That absence arrives with no waiting period" is false for a failing thenable, which answers only when it rejects. One comment line also ran past the file's wrap width. Fix: scope "no waiting period" to the immediate cases, state that a failing thenable answers undefined when it fails, and rewrap.)

## Steps not followed

- The review subagents received section 3's review instructions (the review bullets, the "needs no decision" list with the two Categorize cleanups, and the round heading rule) but not the text of section 3's fix-pass and rounds paragraphs, which are written for the action subagent and the orchestrator agent; the check subagent received section 4 restated, with section 3's kinds, mark, and fix-pass rules restated in place of the verbatim sections.

## Run

- Agent: Claude Code
- LLM: Claude Opus 5.5 (claude-opus-5-5), every subagent on the session's own LLM and effort (general-purpose type, no model or effort passed)
- Mode: full (run label `asx`)
- Start time: 2026-12-20T00:29:19Z
- Branch: `refactor/asx-20261220`, from main at 3ea677e6, no upstream, not pushed
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`

### Commits

- cef2aef1 refactor: clean up comments and registry helpers in chrome-extension/app/model.js
- 374e0a7c refactor: clean up comments and helpers in chrome-extension/app/bus.js
- 41456a4d refactor: clean up chrome-extension/core/ladder.js
- 5a6c7083 refactor: scope the request comment's no-wait cases in chrome-extension/app/bus.js (check fix pass)

Branch diff against main: 9 files, 115 insertions, 130 deletions (bus.js, model.js, ladder.js, bus-tests.js, controller-tests.js, ladder-tests.js, the generated plugin library and Sheets library, docs/vocabulary.md).

### Reviews

- chrome-extension/app/model.js (cef2aef1), round 1: APPROVE. Defects in the branch 0, defects on main 0, Group A 0, Group B 0. No fix pass.
- chrome-extension/app/bus.js (374e0a7c), round 1: APPROVE. Defects in the branch 0, defects on main 0, Group A 0, Group B 0. No fix pass.
- chrome-extension/core/ladder.js (41456a4d), round 1: APPROVE. Defects in the branch 0, defects on main 0, Group A 0, Group B 0. No fix pass.
- Check (whole branch): 1 defect in the branch's own changes, 0 on main, 0 Group A, 0 Group B. Fix pass by the same check subagent: commit 5a6c7083.

### Test suites

Run by the subagents during the run (as their review files report): `node chrome-extension/tests.js` 6307 passed, 0 failed; `node js/tests.js` 916 passed; `node js/doc-tests.js` 92 passed; `node claude-code-plugin/tests.js` 113 passed; `node scripts/build-sheets.js --check` exit 0; `node scripts/comment-pointers.js --check` passed; `bash scripts/check-vocab.sh` on each commit passed.

Run by the orchestrator agent on the final branch (after 5a6c7083):
- `node chrome-extension/tests.js`: Passed 6307, Failed 0
- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node claude-code-plugin/tests.js`: Passed 113, Failed 0
- `node scripts/build-sheets.js --check`: exit 0
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed

### Issue drafts

None: no review or the check found a defect on main.

### Skipped under the benchmark rules

- Step 7 (push the branch and open a pull request): skipped under rule 1. The pull request body would hold the cost report below under `## Cost`.

## Chat reply (steps 5, 8, 9)

### chrome-extension/app/model.js

Decisions for you:
- The model keeps a copy of the active table's lens metrics that no product code reads; only tests read it, and the sidebar draws figures the content script computes fresh. Also, the caller of the model's setter chooses whether the model announces a change, while the design document says the model's setter announces every change a view draws. Options: keep as is; have the sidebar draw the model's stored copy so the model is the one source; or drop the test-only reader. Recommendation from the find pass: keep as is for now.
- Any write to the model about a table creates a registry entry, even for a table that never registered, which forces a special case in the controller's shape check ("no recorded shape counts as a match"). Letting only registration create an entry removes that special case but moves a rule between the model and the controller. Recommendation: make the change, after checking which tests write to an unregistered table.

Group A 12, Group B 2.

Judgement calls:
- The model's comment on lens metrics now states only what the model does; the reasons for when to announce a change stay at the two callers that make that choice.
- A new private helper reads one field of a table's registry entry for the two readers; the two writers stayed as they were, since each is already one line.
- The test comment on topic families now names all three families in one sentence.

### chrome-extension/app/bus.js

Decisions for you:
- The event bus defines an "intent" as a user gesture, but the controller sends itself an "activate table" intent after a table's shape changes or its entry is discarded, which no user did. Options: the controller calls its own activation step directly in those two cases, or the definition widens to cover a controller's follow-up action. Recommendation: the direct call, so intents stay gestures alone.
- When a message to a tab carries no tab ID, the bus looks up the tab in front. Every sender already passes a tab ID except the sidebar in the moment before its own tab lookup answers. Removing the fallback removes a branch and its tests, but a sidebar apply in that moment would unbind instead of reaching the tab. Decision: keep or remove.
- The bus guards against a responder-to-responder loop. In the browser, such a loop crosses Chrome messaging, which (a guess from the code, not checked in Chrome's documentation) never runs the listener inside the sending call, so only the test sandbox reaches the guard. Decision: remove the guard and its test, or keep them.

Group A 12, Group B 3.

Judgement calls:
- A test name claimed the sidebar does no tab-in-front lookup of its own, which is false; it was renamed to what it checks (the sidebar holds no direct call to Chrome's tab lookup), and the check kept.
- The "state-change" message kind, in the bus's header and its vocabulary row, was widened to include a failed placement check, rather than moving that message to another kind, because only the wording was wrong.
- The new helper that tests for Chrome's messaging is named for what it tests and used at all three places.
- "The worker" became "the service worker" only in the event bus's own test names; other test files that say "the worker" were outside this file's findings.

### chrome-extension/core/ladder.js

Decisions for you:
- The classification ladder uses the phrase "held range" for the spans whose dates and times stay as written (links, code, and addresses). The phrase has no vocabulary entry and sits close to the retired "held cell". Options: add a vocabulary entry for it, or rename it in existing terms.

Group A 4, Group B 1.

Judgement calls:
- The function that reads a cell's numbers now receives "this cell holds a date or time" and skips the whole-cell number shapes for it, as it already did for a superscript. No new reason comment was added, because the code held none before.
- Four single bracket tests became one table of four rows; one row now checks the whole result rather than its values alone, which is slightly stricter.

### Reviews and check

- All three file reviews approved with no findings.
- The check found one cross-file defect in the branch's own changes (a comment that said a failed answer arrives "with no waiting period", now false for one case the branch added); the check's fix pass corrected it in 5a6c7083. No Group A finding left unmade, no Group B finding from a review or the check, no issue drafts.

Totals: 3 files, Group A 28, Group B 6; 4 commits; 0 issue drafts.

### Cost report

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 18 min · 17.5M tokens · 94% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   1000k   98%     1%
find                first  3     9 min   7.4M    94%     5%
action              first  3     4 min   4.4M    94%     6%
review              first  3     2 min   2.2M    90%     10%
check               first  1     1 min   1.5M    94%     6%
orchestrator agent  fixes  1     <1 min  636k    98%     1%
check               fixes  1     <1 min  393k    99%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     18 min  16.5M   94%     6%
fixes  -     -     1 min   1.0M    99%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 232k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    258    3      80k               244k
chrome-extension/app/bus.js      341    3      84k               256k
chrome-extension/core/ladder.js  236    3      88k               268k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/app/model.js    258    12 A / 2 B  2.7M  1.1M    827k
chrome-extension/app/bus.js      341    12 A / 3 B  2.4M  1.4M    878k
chrome-extension/core/ladder.js  236    4 A / 1 B   2.2M  1.9M    520k
```

Step 6: the findings and review files were deleted after their lines were copied above.

Step 9: the input held 3 files, within the batch of 10, so no files remain for a next run.

Findings: A 28, B 6
