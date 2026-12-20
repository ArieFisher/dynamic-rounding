# Refactor benchmark session

- Agent: Claude Code
- LLM: Claude Opus 5.5 (claude-opus-5-5), session's default effort; every subagent ran as the general-purpose type with no model or effort passed, so on the same LLM and effort.
- Skill: refactor, read as a file from `docs/private/benchmark-skill/SKILL.md`
- Mode: full (run label `asx`)
- Run start (UTC): 2026-12-20T22:36:17Z
- Branch: `refactor/asx-20261220`, from main at `cf2e488e`, not pushed
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`

## Findings

### asx-20261220-chrome-extension-app-model.js.md

- chrome-extension/app/model.js:8-9: the header comment states "A publishing setter updates its field, then publishes the whole new value through DR_BUS". This is false for two of the four publishing setters: line 70 `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {})` and line 47 `DR_BUS.publish('state:lensMetricsChanged', {})` publish an empty payload. Only setTableSettings (line 189) and recordError (line 100) publish the whole value. Reword to "publishes the change through DR_BUS", or name the two that carry the whole value. [A]
- chrome-extension/app/model.js:22-23: "The record is plain-value data, so the notice can cross to the extension's pages." is false: the lens metrics notice carries no record (line 47 publishes `{}`; the vocabulary's lens metrics notice row: "Its payload is empty."). Delete the sentence. [A]
- chrome-extension/app/model.js:19-22, chrome-extension/content.js:190-191, chrome-extension/content.js:958-961, chrome-extension/tests/controller-tests.js:2489-2490 and 2574-2577: the reason the redraw read stores the figures without publishing and a re-apply pass publishes the lens metrics notice is written in full in four places. Keep the model.js comment over `activeLensMetrics`, and cut the content.js and test copies to a pointer to it (e.g. "the lens metrics comment in app/model.js holds why"). [A]
- chrome-extension/app/model.js:58: "With no change, the setter publishes nothing." repeats line 70, `if (change) DR_BUS.publish(...)`. Delete the sentence. [A]
- chrome-extension/tests/controller-tests.js:179-182: the comment says "no topic falls outside the two families", then a second comment adds "The third family, request"; line 183 lists three families. Merge into one comment: "and no topic falls outside the three families (request: a topic whose one responder returns an answer to the publisher)". [A]
- chrome-extension/tests/controller-tests.js:336: the test name "static scan (hardened): neither table-pillbox-view.js nor content.js assigns DR_MODEL's private field names directly" carries "(hardened)", a word about the test's history, not its input or result. Drop "(hardened)", so the name reads "static scan: neither table-pillbox-view.js nor content.js assigns DR_MODEL's private field names". [A]
- chrome-extension/app/model.js:26-33: copyLensMetrics restates the metrics record's shape field by field (roundingError, distinctValues, significantDigits), a second copy of the shape `lensMetrics` returns in chrome-extension/lib/dr-number/metrics.js:44-51. A field added to the metrics record drops out of the model's copy and out of the changed check in sameLensMetrics without any failure. The record is plain-value data, so a generic deep copy (`metrics ? JSON.parse(JSON.stringify(metrics)) : null`) keeps one definition of the shape. [A]
- chrome-extension/app/model.js:110 (and lines 137, 140, 156, 188, 202, 220, 229): `_ensureEntry` is the module's only private function with an underscore prefix; copyLensMetrics, sameLensMetrics, and copyErrorRow have none. Rename to `ensureEntry` in the file and in the comment on line 137. No code outside the file names it (only a historical research note, which stays). [A]
- chrome-extension/app/model.js:39-41: getActiveLensMetrics has no reader outside the tests (`grep DR_MODEL.getActiveLensMetrics` finds only chrome-extension/tests/controller-tests.js). The redraw read's answer comes from extractPreviewSamples (content.js:189), not from the model, so the stored figures serve only as the baseline for the changed check in setActiveLensMetrics. Option: keep only that baseline, drop the getter and both copies, and test through the lens metrics notice and the redraw read's answer. Cost: an exported function goes, and docs/design.md:82 and the vocabulary's lens metrics row ("The application model holds them for the active table alone") need rewording. [B]
- chrome-extension/app/model.js:137-138: every setter creates a registry entry for a table that registerTable never saw, so hasTable and getRegisteredTables count a table with no shape fingerprint and no table pillbox. Option: only registerTable creates an entry, and a setter on an unregistered table does nothing. This changes failure paths (a write that races a teardown), and many tests write to unregistered fake tables. [B]
- chrome-extension/app/model.js:68: setActiveTable drops the lens metrics only when the element changes. A shape change that registers fresh on the same element publishes `switched` (content.js:360-368), and line 57 states that "its registry entry is new", yet the previous entry's figures stay as the baseline for the next re-apply pass. Option: drop the figures on every `switched` or `discarded` change. Effect: the next re-apply pass after such a switch publishes a lens metrics notice, and the sidebar sends one more redraw read. [B]

### asx-20261220-chrome-extension-app-bus.js.md

- bus.js:76-78, comment on `state:placementFault`: "the table's index in the registry" differs from the vocabulary's placement fault row ("the table's place in the registry") and from the payload field `place`; "the view" does not name its referent, the table pillbox view. Change both words. [A]
- bus.js:117-121, comment on `senderTabId`: "The sidebar compares it with its bound tab's tab ID" names the sidebar as the one reader, but the service worker reads `meta.tabId` too: `if (meta.tabId === null) return; submitCapture(meta.tabId, ...)` (background.js:190-191) addresses a placement fault's capture to the sending tab, and background.js:177 and 181 reject a submit request from a tab. Name both readers. [A]
- tests/bus-tests.js:608, comment above `noContextPublishesWhatItSubscribes`: "request() sends only to a tab, never to its own context" is false; `CARRIERS[TOPICS[topic].route](topic, payload, opts, callback)` (bus.js:286) also sends on the extension-pages carrier, the route of `request:submitsOn` and `request:submitCapture`. Change to "request() never delivers to its own context". [A]
- bus.js:241, 283, 292: three copies of the Chrome-runtime presence test (`typeof chrome === 'undefined' || !chrome.runtime`, and its negation in the listener registration). Merge into one helper that `publish()`, `request()`, and the listener registration call. [A]
- bus.js:100-105, `decodeMessage`: copies the whole message, then deletes the topic field; `const { [TOPIC_FIELD]: topic, ...payload } = message` does it in one step. [A]
- bus.js:129, comment above `deliverLocally`: "Delivery is synchronous" varies the vocabulary's event bus row ("Delivery inside the publishing context is immediate"); tests/bus-tests.js:25 repeats "Same-context delivery is synchronous". Use "immediate" in both. [A]
- bus.js:203-207, comment in `sendToTab`: "returning quietly would leave a silent miss, a message sent that no context receives, with no error and no log row" uses more words than its content; e.g. "returning quietly would drop the message with no error and no log row". [A]
- bus.js:187, `sendToExtensionPages`: declares `opts`, which it never reads; the carriers table calls every carrier with the same arguments, so the parameter can go. [A]
- bus.js:308-313, the responder's depth guard and its comment "A cycle from one responder to another never passes through publish(), so this guard alone limits it": in the extension a responder cannot re-enter the listener on the same call stack, because `request()` from a content script either answers undefined at once (no chrome.tabs) or goes through Chrome's messaging, which delivers later and never to the sender's own frame (guess from Chrome's runtime.sendMessage documentation; not re-read this pass). Only the test `busDepthGuardCoversResponders`, which calls the listener from inside a responder, reaches the guard. Decide: keep the guard as a defense for a future synchronous carrier, or remove it with its test and comment. [B]
- bus.js:205 ("every requester"), bus.js:279 ("its requester holds its own longest wait"), and background.js:175 ("the one requester") call a request's sender "requester", while the vocabulary's request topic row calls it "the publisher", and `publish()` throws on a request topic. Decide: add "requester" to the vocabulary for the caller of `request()`, or replace "requester" with "publisher". [B]

### asx-20261220-chrome-extension-core-ladder.js.md

- ladder.js:141, readNumberCell doc comment: "a suffix" is a retired synonym (vocabulary row "magnitude suffix", Not column "suffix (a magnitude suffix)"); write "a magnitude suffix". [A]
- ladder.js:22-27, 208, 212: `isWholeCellQuoted(trimmedText)` names the vocabulary's "quoted cell" in other words, and `trimmedText` in classifyCell has this one reader. Rename to `isQuotedCell(text)`, trim inside it, and drop the `trimmedText` local; no other hand-written caller (only the generated js/round_dynamic.js and claude-code-plugin/hooks/library.js, which the Sheets build rewrites). [A]
- ladder.js:93-94, dateTimeStretches doc comment: "A held clock time with an AM/PM still counts for that last rule" is false for an impossible time. readClockTime in core/dates.js returns `{ impossible: true, start, end }` with no `meridiem`, so `times.some((t) => t.meridiem)` (line 102) skips it: "12:45 - 13:30 PM" with times on gives a time stretch over "12:45" (checked by running classifyCell). Correct the sentence to "A clock time with an AM/PM held by a markup range or an address still counts for that last rule; an impossible one does not." [A]
- ladder.js:102, behavior behind the finding above: should an impossible time written with an AM/PM ("13:30 PM") hold the cell's clock times that have no AM/PM, as a valid one does? The vocabulary's clock time row ("A clock time with no AM/PM in a cell that holds one with AM/PM stays as written") and impossible time row ("outside 1 to 12 with an AM/PM") leave it open. Recommend: yes, count it, since the AM/PM the page wrote shows the cell uses the 12-hour clock; this needs `meridiem` kept on the impossible time and a ladder test. [B]
- ladder.js:197-198, classifyCell doc comment: "the readers after it never read its characters" is false for numbers. Line 230 `extractNumbersInText(text)` reads the full text, dates and times included, and line 233 `.filter((m) => !isMasked(masked, m))` drops each match that overlaps one. Reword to "the date and time readers after it read the text with its characters blanked, and a number that overlaps it takes no stretch." [A]
- ladder.js:211 with core/numbers-in-text.js:118-122 and tests/ladder-tests.js:54-72: classifyCell, the only caller of getExclusionReason outside tests, reads its result as true or false, so the reason strings 'first-row' and 'first-column' have no reader; the fail-closed test builds an isolated scope with a stub only to guard an unknown reason string. Replace it with a boolean `isExcludedCell` and remove the fail-closed test. Group B: it changes the output of a function exported on DR_NUMBER and a global of the Sheets library. Recommend doing it. [B]
- ladder.js:52 and 79 with core/dates.js:412: every caller of findDates writes `findDates(...) || []`. Have findDates (and findBareYears) return [] for a text with no date, and drop the three `|| []`. Group B: it changes the output of a function exported on DR_NUMBER and a global of the Sheets library, and the findDates tests that expect null. Recommend doing it. [B]
- ladder.js:221-223 and docs/design.md:54: the reason an address holds the dates and times inside it is written in full twice ("a changed date or time breaks the address" in the comment; "because a date in its path or query is part of the address" in the design document). Under "Keep the reason beside the code", keep it in the comment and replace the design document's clause with a comment pointer to it. Group B because it changes docs/design.md. [B]

## Steps not followed

None.

## Progress

- Run started.
- Step 1: branch `refactor/asx-20261220` created from main at cf2e488e, no upstream.
- Step 2, `chrome-extension/app/model.js`: find subagent done, Group A 8, Group B 3 (findings file copied into the Findings section at the end of the run).
- Step 2, `chrome-extension/app/model.js`: action subagent done, Group A 8, Group B 3, commit `2dda7d98` "refactor: clean up chrome-extension/app/model.js".
- Step 2, `chrome-extension/app/model.js`: review round 1 on `2dda7d98`: APPROVE. Seven Group A findings, each marked "the lines can stay" (they confirm the commit's changes). One Group B finding: no product code calls `DR_MODEL.getActiveLensMetrics`, only tests do (same as the find's first Group B line). Tests the reviewer ran: extension 6307 passed, 0 failed; JavaScript 916 passed; doc-example 92 passed; plugin 113 passed; Sheets build check exit 0; comment pointer check passed. No fix needed, so no second round.
- Step 2, `chrome-extension/app/bus.js`: find subagent done, Group A 8, Group B 2.
- Step 2, `chrome-extension/app/bus.js`: action subagent done, Group A 8, Group B 2, commit `9edb384d` "refactor: clean up chrome-extension/app/bus.js".
- Step 2, `chrome-extension/app/bus.js`: review round 1 on `9edb384d`: APPROVE. Eight Group A findings, each confirming a change and marked "the lines stay"; no defect, no Group B. Tests the reviewer ran: extension 6307 passed, 0 failed; JavaScript 916 passed; doc-example 92 passed; plugin 113 passed; Sheets build check exit 0; comment pointer check passed. No fix needed.
- Step 2, `chrome-extension/core/ladder.js`: find subagent done, Group A 4, Group B 4.
- Step 2, `chrome-extension/core/ladder.js`: action subagent done, Group A 4, Group B 4, commit `ef419a13` "refactor: clean up chrome-extension/core/ladder.js".
- Step 2, `chrome-extension/core/ladder.js`: review round 1 on `ef419a13`: APPROVE. Group A findings confirming each change; one nit, Group A, marked "lines can stay": the `dateTimeStretches` comment (ladder.js:94-96) leaves out a third case, a time that continues a number, which also has no AM/PM field. Left unmade because the reviewer marked it as one that can stay. Tests the reviewer ran: extension 6307 passed, 0 failed; JavaScript 916 passed; doc-example 92 passed; plugin 113 passed; Sheets build check exit 0; comment pointer check passed.
- Step 3: check subagent on the whole branch: no defect, one Group A finding marked "lines can stay": the bus.js comment above `senderTabId` (around lines 116-122) says the service worker reads the tab ID "to reject a submit request from a tab", but the check covers both of the sidebar's requests, `request:submitsOn` (not a submit) and `request:submitCapture`. Left unmade because the check marked it as one that can stay. FYI only: the same third-case gap in the `dateTimeStretches` comment the ladder review named.
- Suites rerun after the check (orchestrator): extension 6307 passed, 0 failed; JavaScript 916 passed, 0 failed; doc-example 92 passed, 0 failed; plugin 113 passed, 0 failed; Sheets build check exit 0; comment pointer check 58 pointers to 39 comments passed.

## Commits

- `2dda7d98` refactor: clean up chrome-extension/app/model.js
- `9edb384d` refactor: clean up chrome-extension/app/bus.js
- `ef419a13` refactor: clean up chrome-extension/core/ladder.js

## Reviews

- `chrome-extension/app/model.js`, commit `2dda7d98`, round 1: APPROVE. Findings: seven Group A findings, each confirming one change of the commit and marked "the lines can stay" (header comment wording, two deleted sentences, the JSON deep copy of the metrics record, the `_ensureEntry` to `ensureEntry` rename, the pointers to the comment on `activeLensMetrics`, the controller test comment and test name). One Group B finding: no product code calls `DR_MODEL.getActiveLensMetrics`, only tests do; whether to remove the getter or have the redraw read answer from the model is a product decision (a repeat of the find subagent's first Group B line). No defect.
- `chrome-extension/app/bus.js`, commit `9edb384d`, round 1: APPROVE. Findings: eight Group A findings, each confirming one change and marked "the lines stay" (placement fault comment, `senderTabId` comment, "immediate" wording, the `request()` test comment, the `sendToTab` comment, the one-step `decodeMessage`, the `hasRuntime()` helper, the dropped `opts` parameter with the carrier argument order). No defect, no Group B.
- `chrome-extension/core/ladder.js`, commit `ef419a13`, round 1: APPROVE. Findings: Group A findings confirming the `isQuotedCell` rename, the "magnitude suffix" wording, the `dateTimeStretches` and `classifyCell` comments, and the rebuilt generated libraries; one nit, Group A, lines can stay: the `dateTimeStretches` comment (ladder.js:94-96) leaves out a third case, a time that continues a number, which also has no AM/PM field. No defect.
- Check, whole branch: no defect. One Group A finding, lines can stay: the `bus.js` comment above `senderTabId` (around lines 116-122) says the service worker reads the tab ID "to reject a submit request from a tab", while the check covers both of the sidebar's requests, `request:submitsOn` (which is not a submit) and `request:submitCapture`. FYI only, no action: the same third-case gap in the `dateTimeStretches` comment.

## Test suites

Run by each reviewer on its commit, and by the orchestrator agent after the check, all on the branch, with the same results each time:

- `node chrome-extension/tests.js`: 6307 passed, 0 failed
- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed

## Issue drafts

None. No review and no check returned a defect on main, so the skill files no `[follow-up]` issue.

## Pull request

Skipped under benchmark rule 1: no push, no pull request. The body would hold the cost report below under `## Cost`, in a `text` code block.

## Chat reply (step 5)

**chrome-extension/app/model.js**

- The model's stored copy of the lens metrics has no reader outside the tests: the redraw read answers its figures from its own computation, so the model's copy serves only to tell whether a re-apply pass changed the figures. Option: keep only that comparison, drop the getter and the copies, and test through the lens metrics notice and the redraw read. Cost: one exported function goes, and the design document and the vocabulary's lens metrics row need rewording. (The review returned the same point as a Group B finding.)
- Every settings write creates a registry entry for a table that never registered, so the registry can count a table with no shape fingerprint and no table pillbox. Option: only registration creates an entry, and a write to an unregistered table does nothing. This changes failure paths, such as a write that races a teardown, and many tests write to tables they never registered.
- When a table registers fresh on the same page element after a shape change, the model keeps the old table's lens metrics as the comparison point for the next re-apply pass. Option: drop the figures on every table switch or discard. Effect: the next re-apply pass after such a switch publishes a lens metrics notice, and the sidebar sends one more redraw read.
- Group A 8, Group B 3.
- Judgement calls: the model's header comment now says a setter "publishes the change", without naming the two setters that carry the whole value, so it stays true when a setter is added. The copies of the lens metrics reason in the content script and the tests now point to the model's comment and keep the facts that comment does not hold; the content script comment now says a burst publishes "at most once". The test name drops "(hardened)" and keeps "directly", which separates an assignment from a write through a setter. The metrics record is now copied through JSON, which is safe because it holds only finite numbers and null.

**chrome-extension/app/bus.js**

- The event bus has a depth guard on responders that no real path in the extension reaches, as far as the finder could tell (a guess from Chrome's messaging documentation, not re-read): only one test, which calls the listener from inside a responder, reaches it. Option: keep it as a defense against a future same-context carrier, or remove it with its test and comment.
- Comments in the event bus and the service worker call the sender of a request the "requester", while the vocabulary calls it "the publisher", and a publish of a request topic fails. Option: add "requester" to the vocabulary for the caller of a request, or replace "requester" with "publisher".
- Group A 8, Group B 2.
- Judgement calls: dropping the unread options parameter of the extension-pages carrier meant reordering the tab carrier's parameters, callback before options, so both carriers take the same leading arguments. The new runtime test helper is named to sit beside the existing tab carrier test. Edited comments were rewrapped to the width of the comments around them.
- Left unmade (from the check): the comment on the sender's tab ID says the service worker rejects "a submit request from a tab", but the service worker applies that check to both sidebar requests, one of which only asks whether submits are on. Reason: the check marked the lines as ones that can stay, since the service worker's own comment covers both requests.

**chrome-extension/core/ladder.js**

- Should an impossible clock time written with AM/PM ("13:30 PM") keep the cell's other clock times without AM/PM as written, as a valid AM/PM time does? Today it does not. Recommendation from the finder: yes, since the AM/PM the page wrote shows the cell uses the 12-hour clock; it needs the AM/PM kept on the impossible time and a new test.
- The exclusion check returns a reason ("first-row" or "first-column") that no caller reads, and one test exists only to guard an unknown reason. Option: return true or false and remove that test. It changes the output of a function the number library and the Sheets library expose. Recommendation from the finder: do it.
- The date finder returns nothing instead of an empty list for a text with no date, so every caller adds its own fallback. Option: return an empty list and drop the fallbacks. It changes the output of a function the number library and the Sheets library expose, and the tests that expect nothing. Recommendation from the finder: do it.
- The reason an address keeps the dates and times inside it is written in full both in the classification ladder's comment and in the design document. Option: keep it in the comment and replace the design document's clause with a pointer to it. This changes the design document.
- Group A 4, Group B 4.
- Judgement calls: the quoted-cell check now trims the text itself, so the ladder trims a cell's text only after the range and exclusion checks; the result is the same for every cell. The corrected ladder comment keeps "a value held stays as written and takes no stretch" and replaces only the false half.
- Left unmade (from the review): the comment on the AM/PM rule names two cases, a held time that counts and an impossible time that does not, and leaves out a third, a time that continues a number, which also does not count. Reason: the reviewer marked the lines as ones that can stay; the sentence is incomplete, not false, and the case is very unlikely.

**Totals:** Group A 20 made, plus 2 more from a review and the check left unmade; Group B 9.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 18 min · 16.8M tokens · 94% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.5M    98%     1%
find                first  3     8 min  6.6M    94%     5%
action              first  3     4 min  4.2M    94%     6%
review              first  3     2 min  2.3M    90%     9%
check               first  1     1 min  1.8M    94%     5%
orchestrator agent  fixes  1     1 min  389k    96%     3%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     17 min  16.4M   94%     5%
fixes  -     -     1 min   389k    96%     3%

Orchestrator agent, first pass, by file (setup before the first file: 6 turns, 459k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    256    4      78k               323k
chrome-extension/app/bus.js      337    4      86k               358k
chrome-extension/core/ladder.js  241    4      95k               391k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/app/model.js    256    8 A / 3 B  2.2M  1.8M    857k
chrome-extension/app/bus.js      337    8 A / 2 B  1.7M  949k    670k
chrome-extension/core/ladder.js  241    4 A / 4 B  2.7M  1.4M    773k
```

## Remaining files (step 9)

None: the input held 3 files, within the batch of 10.

Findings: A 22, B 9
