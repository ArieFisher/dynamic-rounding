# Refactor skill run (benchmark session)

## Findings

- model.js:8-9, header comment: "A publishing setter updates its field, then publishes the whole new value through DR_BUS" is false. setActiveTable (line 70, `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {})`) and setActiveLensMetrics (line 47, `DR_BUS.publish('state:lensMetricsChanged', {})`) publish an empty payload; only recordError and setTableSettings carry the new value. Reword: a publishing setter updates its field, then publishes its state-change topic through DR_BUS; the error state and settings notices carry the new value, and the active-table and lens metrics notices carry none. [A]
- model.js:22-23, lens metrics comment: "The record is plain-value data, so the notice can cross to the extension's pages." is false. The lens metrics notice carries `{}` (line 47), so the record never crosses on it. Delete the sentence. [A]
- model.js:19-22 holds the reason a redraw read stores the figures without publishing and a re-apply pass publishes on a change. The same reason is written in full again in content.js:189-190 ("The answer already carries the lens metrics, so the responder stores them without publishing the lens metrics notice."), content.js:958-961 ("A re-apply pass sends no settings notice, so the model publishes the lens metrics notice ..."), and tests/controller-tests.js:2574-2577. Keep the model.js comment, and replace each other copy with a pointer to the comment above `activeLensMetrics` in app/model.js. [A]
- model.js:51-53: getActiveTable sits under the "--- The active table's lens metrics ---" heading (line 17), apart from its field under "--- Active table ---" (line 14-15). Move it up beside `activeTable`, before the lens metrics section. [A]
- model.js:66-67, comment in setActiveTable: "a switch drops the previous table's" does not match the condition `if (table !== activeTable)` (line 68). A switched notice onto the same element, which the shape check sends after a fresh registration (content.js:368; the comment at model.js:56-57 states the case), keeps the figures. Reword to "a change to another table drops the previous table's". [A]
- model.js:110: `_ensureEntry` alone carries a leading underscore among the closure's private helpers (`copyLensMetrics`, `sameLensMetrics`, `copyErrorRow`); nothing outside model.js names it. Rename to `ensureEntry` at lines 110, 137, 140, 156, 188, 202, 220, 229. [A]
- model.js:155: setTableOriginal's parameter `value` holds a whole CellRecord (content.js:468 passes `record`; getTableOriginalText at line 171 reads `original.value`), so the name reads as the record's `value` field. Rename the parameter to `record`. [A]
- tests/controller-tests.js:601 "(b) ...", :792 "(g) ...", :849 "(h) Registry, part 1", and tests/table-registration-tests.js:1027 "(h) Registry, part 2": the test group headings over the model's registry and state carry letter labels from a list the repository no longer holds, against "Name the referent" in AGENTS.md. Drop the letter labels. The function name `registrySprint_reregisterAfterUnregisterGetsFreshEntry` (controller-tests.js:853) names a sprint, not the behavior; rename to `registry_reregisterAfterUnregisterGetsFreshEntry`. [A]
- model.js:39, getActiveLensMetrics: no product code reads the model's lens metrics; only tests/controller-tests.js calls the getter. The stored figures serve only the change test in setActiveLensMetrics, and the redraw read answers figures it computes fresh (content.js:187-192), then writes them into the model. docs/design.md:82 and chrome-extension/README.md:33 say the figures "live in the application model", which reads as the source the sidebar draws from. Decision: (a) keep the field and getter, and correct the two documents to say the model holds the last figures so it can tell when a re-apply pass changed them; (b) drop the getter and keep a private last-figures value, moving the tests to observe the notice and the redraw read's answer. Recommendation: (a), because the getter costs nothing and the tests read the model's state directly; the fix is the document wording. [B]
- model.js:137-138, `_ensureEntry` in every setter: a setter call on a table that never registered creates a registry entry with no shape fingerprint and no table pillbox, and `hasTable` then returns true for it. No product path reaches this: every setter call in content.js (lines 32, 220, 355, 468, 592) targets a registered table, and line 24 checks `hasTable` before the lens choice. Only tests rely on it, and the null-fingerprint branch (model.js:127-129, content.js:344) exists for such an entry. Decision: (a) keep; (b) have the setters write only to an existing entry, fail closed on an unregistered table, and drop the null-fingerprint branch, updating the tests that register through a setter. Recommendation: (b), so "registered" has one meaning and one writer; it changes what an exported function does for an unregistered table, so it needs a choice. [B]
- chrome-extension/app/bus.js:205 and :279: the comments say "requester" for the side that sends a request, while the vocabulary's request topic row and the comment at :305 ("close the publisher's callback") say "publisher". Write "publisher" at both. [A]
- chrome-extension/app/bus.js:117-121: the senderTabId comment names the sidebar as the one reader of the sender's tab ID ("The sidebar compares it with its bound tab's tab ID."), but the service worker also reads it: `meta.tabId === null` at background.js:177 and :181 tells a sidebar request from a content script's, and `submitCapture(meta.tabId, ...)` at background.js:191 takes a placement fault's tab. Name both readers. [A]
- chrome-extension/app/bus.js:166-167: the comment calls sendThenAnswer "One Chrome send" whose onAnswer "receives the responder's answer", but sendToTab at :223 also passes `chrome.tabs.query`, whose callback receives the tab list, not a responder's answer. Reword to cover a Chrome call with a callback: onAnswer receives the callback's value, or undefined when the call throws. [A]
- chrome-extension/app/bus.js:151: withDepthGuard's parameter `deliver` also runs a responder (`answer = responder(payload, { tabId })` at :311-313), which delivers nothing. Rename the parameter to `run`. [A]
- chrome-extension/app/bus.js:241, :283, :292: the same Chrome presence test (`typeof chrome === 'undefined' || !chrome.runtime`, and its negation at :292) is written three times. Merge into one local helper that reads the global at call time. [A]
- chrome-extension/app/bus.js:76: "A table pillbox the view drew wrong" uses neither vocabulary term for the topic's cause. The vocabulary's placement fault row says the table pillbox view publishes it "when a placement check fails". Write "A failed placement check, from the table pillbox view: { code, place }, ...". [A]
- chrome-extension/tests/bus-tests.js:608: the comment says "request() sends only to a tab, never to its own context", but `request:submitsOn` and `request:submitCapture` carry the route extension-pages (bus.js:59-60), and request() sends on `CARRIERS[TOPICS[topic].route]` (bus.js:286). Write "request() never sends to its own context". [A]
- chrome-extension/app/bus.js:10-12: the header defines the intent family as "A gesture: the user did something", and the vocabulary's intent topic row says it carries "what the user did". But the controller itself publishes `intent:activateTable` for a shape change (content.js:368, `change: 'switched'`) and for a discarded registry entry (content.js:386, `change: 'discarded'`), neither a user gesture, and then subscribes to its own intent (content.js:22). Choose: the controller calls the application model's setter directly for those two cases and the intent stays a gesture, or the intent family's definition widens to "a request for the controller to change state". Recommend the first: the controller already writes the model directly elsewhere (content.js:31), so the detour through the bus adds a path. Moves a write between the bus and a direct call, so it is not Group A. [B]
- chrome-extension/app/bus.js:308-313: the responder-side depth guard covers "a cycle from one responder to another". A responder reaches another responder only through request(), which leaves through a Chrome messaging call; whether Chrome then runs the receiving listener inside that call or later needs checking against Chrome's messaging documentation (unchecked). If later, the guard never fires in the browser, and only the test sandbox reaches it, by calling the listener directly from inside a responder (bus-tests.js:486-494). Choose: keep the guard as cheap insurance, or remove it, its comment, and that test after confirming Chrome's delivery timing. Removal drops a failure path, so it is not Group A. [B]
- Line 141 (readNumberCell doc comment): "a suffix" uses a retired synonym; the vocabulary's "magnitude suffix" row retires "suffix (a magnitude suffix)". Write "a magnitude suffix". [A]
- Lines 16, 147, and 215 (header comment, readNumberCell comment, classifyCell comment): the comments say "superscript span(s)" for what the code holds as `superscriptRanges` (from `getSuperscriptRanges`), and the vocabulary's masked range row calls a superscript a masked range. Write "superscript range(s)" so comment and code use one word. [A]
- Line 62 (readDatesAndTimesHoldingRanges doc comment): "a held range: a markup range or an address" introduces "held range", which no vocabulary row defines. Write "each one that overlaps a markup range or an address", and rename the local parameter `heldRanges` (line 73, its one caller at line 226 passes `[...markupRanges, ...addressRanges]`) to `markupAndAddressRanges` to match. [A]
- Line 120 (maskedRanges doc comment): "every number that overlaps an entry" uses "entry", which the vocabulary retires (in the classified-cell sense) and which reads ambiguously here. Write "every number that overlaps one of them". [A]
- Lines 197-198 (classifyCell doc comment): "the readers after it never read its characters" is false for numbers: line 230 `? extractNumbersInText(text)` reads the full text, dates and times included, and line 233 `.filter((m) => !isMasked(masked, m))` drops each number that overlaps a date or time span. Only the clock-time reader reads with dates blanked (line 53). Rewrite as "and no number that overlaps it takes a stretch". [A]
- Lines 208-212 (classifyCell): three guards in a row each return `{ stretches: [] }`, and `trimmedText` has one reader. Merge into one `if` over `!isInRanges(...) || getExclusionReason(...) || isWholeCellQuoted(text.trim())` and drop `trimmedText`. [A]

## Steps not followed

- "Send no chat output until every step has finished": the orchestrator agent sent four one-line progress notes in chat during the run, because the session harness asked for a short status update each time; no other chat output was sent.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (claude-opus-5-5). Every subagent: general-purpose type, no model or effort passed, so each ran on the session LLM and effort.
- Mode: full. Run label: asx. Branch: refactor/asx-20261220 (local only; not pushed, under benchmark rule 1).
- Start time: 2026-12-20T17:39:07Z
- Batch: chrome-extension/app/model.js, chrome-extension/app/bus.js, chrome-extension/core/ladder.js (no remaining files).

## Progress

- Step 1: started.
- Step 1: branch refactor/asx-20261220 created from main 9eb26fc2.
- model.js find: Group A 8, Group B 2.
- model.js action: 8 Group A cleanups made, 2 Group B; commit 2b2a412e "refactor: clean up chrome-extension/app/model.js".
- model.js review round 1: APPROVE. Findings: (1) Group A nit, can stay: tests/controller-tests.js:2574 pointer says the model comment "holds when a re-apply pass and a redraw read publish the lens metrics notice"; a redraw read never publishes it. (2) Group A FYI, can stay: controller-tests.js:168-319 still holds letter labels "(a)"-"(e)" outside the diff. Suites: chrome-extension tests 6307 passed 0 failed; comment-pointers --check passed; build-sheets --check passed; check-vocab passed. Both findings left unmade (reviewer marked them as able to stay); no follow-up commit, so no second round.
- bus.js find: Group A 7, Group B 2.
- bus.js action: 7 Group A cleanups made, 2 Group B; commit 1ea41d22 "refactor: clean up chrome-extension/app/bus.js" (subject per git log below).
- bus.js review round 1: APPROVE, no findings (every change confirmed Group A, can stay). Suites: chrome-extension tests 6307 passed 0 failed; comment-pointers --check passed; check-vocab passed. No follow-up commit.
- ladder.js find: Group A 6, Group B 0.
- ladder.js action: 6 Group A cleanups made, 0 Group B; commit 0ea83af1 (subject below).
- ladder.js review round 1: APPROVE. Finding: Group A, low, can stay: the commit message calls "superscript range" a vocabulary term, but the vocabulary has no row for it. Left unmade (reviewer marked it as able to stay). Suites: chrome-extension 6307 passed 0 failed; js/tests.js 916 passed 0 failed; doc-tests 92 passed 0 failed; plugin 113 passed 0 failed; build-sheets --check clean; comment-pointers --check passed; check-vocab passed. No follow-up commit.
- Step 3: check subagent started.
- Check subagent: no findings (no defect, no Group A, no Group B). It ran: comment-pointers check passed (58 pointers), check-vocab over the branch range passed, extension suite 6307 passed 0 failed.
- Orchestrator re-ran: extension suite 6307 passed 0 failed; build-sheets --check passed (no output, exit 0).
- Step 4: refactor-cost.js ran without error (cost report below).
- Step 6: findings files deleted after their lines were copied into this file.
- Step 7: skipped (benchmark rule 1: no push, no pull request).
- Step 8: no remaining files.

## Commits

- 2b2a412e refactor: clean up chrome-extension/app/model.js
- 1ea41d22 refactor: clean up chrome-extension/app/bus.js
- 0ea83af1 refactor: clean up chrome-extension/core/ladder.js
- No follow-up commits (every review returned APPROVE with no finding to make).

## Reviews

- model.js (2b2a412e): APPROVE. (1) Group A, nit, can stay: tests/controller-tests.js:2574 pointer says the model comment "holds when a re-apply pass and a redraw read publish the lens metrics notice"; a redraw read never publishes it. (2) Group A, FYI, can stay: controller-tests.js:168-319 still holds letter labels outside the diff.
- bus.js (1ea41d22): APPROVE. No findings.
- ladder.js (0ea83af1): APPROVE. (1) Group A, low, can stay: the commit message calls "superscript range" a vocabulary term; the vocabulary has no row for it.
- check (whole branch): no findings.

## Test suites

- node chrome-extension/tests.js: 6307 passed, 0 failed (each review, the check, and the orchestrator).
- node js/tests.js: 916 passed, 0 failed (ladder review).
- node js/doc-tests.js: 92 passed, 0 failed (ladder review).
- node claude-code-plugin/tests.js: 113 passed, 0 failed (ladder review).
- node scripts/build-sheets.js --check: passed.
- node scripts/comment-pointers.js --check: passed.
- bash scripts/check-vocab.sh --range: passed for each commit and the branch.

## Issue drafts

None. No review or the check found a defect on main, so the skill would open no issue.

## Report (final reply, step 5)

**chrome-extension/app/model.js**

- Decision: no product code reads the lens metrics the application model holds; only the tests call its getter. The redraw read answers figures it computes fresh, then writes them into the model, while the design document and the extension README say the figures "live in the application model", which reads as the source the sidebar draws from. Choose (a) keep the field and getter and correct the two documents to say the model holds the last figures so it can tell when a re-apply pass changed them, or (b) drop the getter, keep a private last-figures value, and move the tests to observe the notice and the redraw read's answer. Recommendation: (a), because the getter costs nothing and the fix is document wording.
- Decision: every model setter creates a registry entry when called on a table that never registered, with no shape fingerprint and no table pillbox, and the model then reports that table as registered. No product path reaches this; only tests rely on it, and a branch that handles a missing fingerprint exists for such an entry. Choose (a) keep, or (b) have the setters write only to an existing entry, fail on an unregistered table, and drop the missing-fingerprint branch, updating the tests that register through a setter. Recommendation: (b), so "registered" has one meaning and one writer; it changes what an exported function does for an unregistered table, so it needs a choice.
- Find: 8 Group A, 2 Group B. Cleanups made: 8.
- Judgement call: the test-heading cleanup named four lettered headings and one test named for a sprint. The same series of registry tests held more lettered headings and five more sprint-named tests, so the action removed every letter in that series and renamed every sprint-named test, since removing only some letters leaves gaps that read as a missing list.
- Judgement call: the heading "(f) continued" became "The magnitude freeze, continued", so it still names the heading it continues.
- Judgement call: the comment over the re-apply pass's lens metrics update kept one fact of its own (the observer collapses a burst into one pass) beside its new pointer to the model's comment, because the model's comment does not hold that fact.
- Group A left unmade (review): a test comment says the model's comment "holds when a re-apply pass and a redraw read publish the lens metrics notice", but a redraw read never publishes it. The reviewer marked the lines as able to stay.
- Group A left unmade (review): the controller tests still hold lettered labels "(a)" to "(e)" on an older series, outside the change. The reviewer marked the lines as able to stay.

**chrome-extension/app/bus.js**

- Decision: the event bus defines an intent topic as a user gesture, but the controller itself publishes the "activate table" intent for a shape change and for a discarded registry entry, neither of which is a gesture, and then receives its own intent. Choose: the controller calls the application model's setter directly in those two cases so intents stay gestures, or widen the definition of an intent to "a request for the controller to change state". Recommendation: the first, because the controller already writes the model directly elsewhere, so the detour through the event bus adds a path.
- Decision: the event bus holds a depth guard against one responder calling another in a loop. A responder reaches another only through a Chrome messaging call, and whether Chrome runs the receiving side inside that call or later is unchecked against Chrome's documentation. If later, the guard never fires in the browser, and only a test reaches it. Choose: keep the guard as cheap insurance, or remove it, its comment, and its test after confirming Chrome's delivery timing.
- Find: 7 Group A, 2 Group B. Cleanups made: 7.
- Judgement call: the service worker's comment above the sidebar's two requests also said "requester"; it became "publisher" too, under the rule to correct every use of an old word in the same change.
- Judgement call: the comment on the Chrome call helper now says the callback's value reaches the answer handler, "such as a responder's answer", rather than listing every case.
- Judgement call: the new helper that tests whether Chrome's messaging is present sits just above its first reader.

**chrome-extension/core/ladder.js**

- No Group B findings.
- Find: 6 Group A, 0 Group B. Cleanups made: 6.
- Judgement call: with the parameter renamed from "held ranges" to "markup and address ranges", the helper that tests a value against those ranges was renamed too, so no name in the function still uses the dropped term.
- Group A left unmade (review): the commit message calls "superscript range" a vocabulary term, but the vocabulary has no row for it. The reviewer marked it as able to stay; the wording matches the function that reads the ranges.

**Branch-wide check:** no findings.

**Totals:** 3 files; 21 Group A and 4 Group B from the find subagents; 21 Group A cleanups made; 0 reverted; 3 review Group A findings left unmade; 0 Group B findings from the reviews or the check.

## Cost

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 19 min · 19.1M tokens · 95% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.3M    98%     1%
find                first  3     7 min  7.3M    95%     5%
action              first  3     7 min  6.9M    96%     4%
review              first  3     2 min  1.9M    88%     12%
check               first  1     1 min  1.5M    94%     6%
orchestrator agent  fixes  1     1 min  381k    96%     3%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     18 min  18.8M   95%     5%
fixes  -     -     1 min   381k    96%     3%

Orchestrator agent, first pass, by file (setup before the first file: 5 turns, 386k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    264    4      78k               323k
chrome-extension/app/bus.js      340    3      86k               266k
chrome-extension/core/ladder.js  237    3      94k               287k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/app/model.js    264    8 A / 2 B  2.9M  3.0M    630k
chrome-extension/app/bus.js      340    7 A / 2 B  1.5M  2.1M    599k
chrome-extension/core/ladder.js  237    6 A / 0 B  2.9M  1.8M    628k
```

Findings: A 21, B 4
