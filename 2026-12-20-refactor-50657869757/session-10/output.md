# Refactor skill benchmark output

## Findings

### chrome-extension/app/model.js

- chrome-extension/app/model.js:75: "so a warning logged on every scroll" uses "warning" where the error state row in docs/vocabulary.md says "warn row"; write "so a warn row logged on every scroll". [A]
- chrome-extension/tests/controller-tests.js:253-254: the comment "so the registry stays authoritative rather than aspirational" uses "registry" for the topic list; the registry row in docs/vocabulary.md holds only the list of tables. Rewrite as "so the topic list stays the one list of topics". [A]
- chrome-extension/app/model.js:8-9: the header says "A publishing setter updates its field, then publishes the whole new value through DR_BUS", but setActiveLensMetrics publishes `DR_BUS.publish('state:lensMetricsChanged', {})` (line 47) and setActiveTable publishes `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {})` (line 70), each with an empty payload. Correct the sentence: recordError and setTableSettings publish the new value; the two active-table setters publish an empty notice. [A]
- chrome-extension/app/model.js:22-23: "The record is plain-value data, so the notice can cross to the extension's pages" is false: the notice carries `{}` (line 47), never the record. Delete the sentence. [A]
- chrome-extension/app/model.js:19-22: the reason the redraw read stores the lens metrics without publishing, and the re-apply pass publishes, is also written in full in chrome-extension/content.js:189-190 ("The answer already carries the lens metrics, so the responder stores them without publishing") and chrome-extension/content.js:957-960 ("A re-apply pass sends no settings notice, so the model publishes the lens metrics notice"). Keep the model's comment and replace the two content.js restatements with "(see setActiveLensMetrics in app/model.js)", keeping content.js's own fact that the observer collapses a burst into one pass. [A]
- chrome-extension/app/model.js:66-67: "so a switch drops the previous table's" does not match the code `if (table !== activeTable) activeLensMetrics = null;` (line 68): the figures drop on any change of table, a right-click activation or a discard included, and do not drop on a `switched` change to the same element. "switch" also reads as the `switched` notice kind. Write "so a change of active table drops the previous table's". [A]
- chrome-extension/app/model.js:58: "With no change, the setter publishes nothing." repeats `if (change)` on line 70. Delete it. [A]
- chrome-extension/app/model.js:77-79 and 192-193: the reason for copying on the way out ("so a caller cannot change the stored rows through a row it ... read back"; "so a caller cannot change the stored settings by changing what it read") is written twice, and copyLensMetrics (lines 26-33, 40) copies for the same reason with no comment. State it once in the header comment, naming the three fields the getters copy (the error rows, the table settings, the lens metrics), and cut the two local copies. [A]
- chrome-extension/tests/controller-tests.js:180-181: "and no topic falls outside the two families" is false: the test below lists three, `const KNOWN_FAMILIES = ['intent', 'state-change', 'request'];` (line 184), and the comment under it calls request "The third family". Write "the three families" and drop the separate "third family" sentence. [A]
- docs/design.md:82: "the setter of each field a view draws publishes the change" is false for setTableStartingLens (model.js:201-204), which writes the offsets the lens control draws and publishes nothing, and for setActiveLensMetrics on a redraw read (model.js:46, `if (publishes && changed)`). Fix the sentence to match the code: the setter publishes the change, except the starting lens and the lens metrics a redraw read stores, which a redraw read's own answer carries. [A]
- chrome-extension/app/model.js:14-71: the "Active table" section declares `activeTable`, then the lens metrics block sits between that field and its getter and setter (lines 51-71). Move getActiveTable, ACTIVE_TABLE_NOTICES, and setActiveTable up under the field, ahead of the lens metrics block. [A]
- chrome-extension/app/model.js:110: `_ensureEntry` is the one private function with a leading underscore; copyLensMetrics, sameLensMetrics, and copyErrorRow have none. Rename it `ensureEntry` here and in its six calls and the comment on line 137; no other file in the repository calls it (the mention in docs/research/issue-review-20260927.md is a historical record and stays). [A]
- chrome-extension/app/model.js:88-93: `hasError` is `errorCount > 0`, a field that `count` determines, and no reader but the capture's redaction shape (chrome-extension/lib/dr-capture/redact.js:200) and tests reads it; the toast view reads only `rows`. Removing it changes the capture, so it needs a decision. Recommendation: remove it, and drop it from the redaction shape. [B]
- chrome-extension/app/model.js:137-138: every setter creates a registry entry for a table that has none, so a write after teardownTableEntry (content.js:384) re-creates an entry with a null fingerprint, which the shape check (content.js:343-344) then never compares. Making a setter on an unregistered table do nothing changes which part creates entries. Recommendation: let registerTable alone create an entry, and have each setter skip an unregistered table. [B]

### chrome-extension/app/bus.js

- chrome-extension/tests/controller-tests.js:180-189: the check "every topic belongs to one of the three known families" tests the event bus's topic list from the controller test piece, beside a weaker copy in the bus test piece ("topic list: every topic carries a non-empty family", bus-tests.js:158). Move the three-family check into the bus test piece's "topic list" group in place of the non-empty check. [A]
- chrome-extension/tests/controller-tests.js:189-235: the test "enumerates exactly the expected topics" and the WORKER_TOPICS table pin a second copy of the topic list, each topic's family and route, with group comments that restate the comments in the topic list in app/bus.js:51-79 almost word for word ("The service worker's two: a click on the menu toggle or the menu toggle with sidebar, and the pull of a capture"). Every topic change edits both copies. Decide whether to delete the copy (the bus test piece already fails on a topic no context file uses, and on a family or route outside the valid values) or keep it as a change detector. [B]
- app/bus.js:308-309: the comment "A cycle from one responder to another never passes through publish(), so this guard alone limits it" is false. The depth counter lives in one context, and a request always leaves its context (app/bus.js:270-272: "it never delivers to same-context subscribers"; a tab send goes from a context that holds chrome.tabs, so never from the content script it reaches, and the extension-pages send never reaches the sender, app/bus.js:25). A responder-to-responder cycle so spans contexts and never raises any one context's counter; only the test's fake listener, which re-enters the same context (bus-tests.js:486-517), reaches the guard. Decide whether to remove the responder's depth guard and its test, which also lets withDepthGuard fold into publish() and drops its `action` parameter and its "while responding to" error text, or to keep it. [B]
- app/bus.js:33-36: the header's load-order paragraph restates the order the manifest, the importScripts line in background.js, and sidebar.html hold, and "after the core folder and the lib/ packages" is no constraint: the bus reads neither. Cut it to the constraint: every context loads the bus before any file that calls DR_BUS, e.g. app/model.js. [A]
- app/bus.js:10-11: "The publisher only publishes it." is unclear and adds nothing the next sentence ("The controller ... determines what changes") does not state. Cut it. [A]
- app/bus.js:76: "A table pillbox the view drew wrong" names "the view" without its referent. Write "the table pillbox view". [A]
- app/bus.js:205-207: "returning quietly would leave a silent miss, a message sent that no context receives, with no error and no log row" uses more words than its content, and the message is never sent. Cut to "returning quietly would drop the message with no error and no log row." [A]
- app/bus.js:272-273: "The topic's route determines the carrier, as it does for a publish." repeats the code on line 286. Cut it. [A]
- chrome-extension/tests/bus-tests.js:608-609: "request() sends only to a tab, never to its own context" is false: request:submitsOn and request:submitCapture carry the route 'extension-pages' (app/bus.js:59-60), and request() sends them on that carrier. Write "request() never sends to its own context". [A]
- app/bus.js:241, 283, 292: the check that Chrome's runtime exists (`typeof chrome === 'undefined' || !chrome.runtime`) is written three times, and publish() and request() each pick the carrier from the route by hand. Merge into one send step that calls the route's carrier, or the answer callback with undefined when no runtime exists, and let publish() and request() both call it. [A]
- chrome-extension/tests/bus-tests.js:305-323 and 382-391: two case tables test one behavior of request(), that the callback receives undefined when nothing answers, one for a tab topic and one for an extension-pages topic. Merge them into one case table with a topic column, under the test-name rule in AGENTS.md. [A]
- app/bus.js:96-98: encodeMessage puts the payload's fields beside the topic field, so a payload with its own `topic` field overwrites the topic name, and the message reaches the subscribers of a different topic or none. No payload holds that field today. Decide whether to nest the payload under its own field (both ends sit in this file; the bus tests that pin "the payload beside the name, nothing else" change), or to throw on a payload that holds a `topic` field. [B]

### chrome-extension/core/ladder.js

- chrome-extension/core/ladder.js:18-19: the header says "The bare names the ladder calls come from the core folder's number files", but `isInRanges` comes from `core/settings.js`, which is no number file; reword to "from the core folder's files loaded ahead of this file". [A]
- chrome-extension/core/ladder.js:61-62, 73-75, 100-101 and 93: "held range" and the field `isHeld` stand for "in a markup range or an address", a term no vocabulary row defines, while the `dateTimeStretches` comment uses "held" in its wider sense (any value that stays as written: impossible, continues a number, no AM/PM); one word holds two meanings, so "A held clock time with an AM/PM still counts" reads two ways. Rename the parameter `heldRanges` to `markupAndAddressRanges`, the field `isHeld` to `isInMarkupOrAddress` (and `isInHeldRange`, `heldValues`, `datesBesideHeld` to match), and write "a markup range or an address" in the comment; every name is local to the file and no value with the field leaves `classifyCell`. [A]
- chrome-extension/core/ladder.js:141: "a suffix" is a retired synonym (Not column of "magnitude suffix"); write "a magnitude suffix". [A]
- chrome-extension/core/ladder.js:224: "the dates and times inside one are held like those inside a link" uses "link" for the concept the code holds as `markupRanges`; write "inside a markup range". [A]
- chrome-extension/core/ladder.js:121-122 and 220: the `maskedRanges` comment says "The identifier reader reads the text without its superscripts", but line 219 keeps each ordinal-suffix superscript in that text (`nonOrdinalSuperscripts`); drop the sentence, since the comment at line 214-218 in `classifyCell` holds the full rule and the parameter name points there. [A]
- chrome-extension/core/ladder.js:164-172 (isMasked): the comment says that among words "05" "stays an identifier", but in "1.2E+05tn" the letters touch "05", so it is no leading-zero identifier, and the ladder returns two number stretches, "1.2" and "05" (checked by running `classifyCell` on it); the exponent rounds as its own number. Whether a unit number in scientific notation should hold its exponent is a behavior choice. [B]
- chrome-extension/tests/ladder-tests.js:54-63: the comment in `classifyCell_unknownExclusionFailsClosed` uses more words than its content needs ("today only ever returns", "instead of silently falling through", "classifyCell's ladder", the parenthesized asides); cut it to: classifyCell holds no stretch for any exclusion reason a future rule returns, and because classifyCell calls getExclusionReason as a bare name, the stub lives in an isolated scope, declared after the real one so it replaces it. [A]
- chrome-extension/tests/ladder-tests.js:423-425: the comment above `leadingZeroIdentifiersAndExponents` repeats the heading at line 348 ("a scientific-notation exponent is an identifier among words and in a cell with a superscript"); keep the leading-zero sentence and drop the repeated exponent clause. [A]
- chrome-extension/core/ladder.js:52 and 79: both `findDates(...) || []` guards exist only because `findDates` (core/dates.js) returns null in place of an empty list; returning [] from `findDates` removes both guards, but it changes an exported function's output, which other callers and tests read. [B]
- chrome-extension/tests/ladder-tests.js:4-79: `classifyCell_outOfRange`, `classifyCell_firstRow`, `classifyCell_firstColumn`, and `classifyCell_quoted` check one behavior of one function (a whole-cell hold: range expression, exclusion, or quotes gives no stretch, and the same cell outside the hold gives one number stretch) as four separate blocks with no group heading; merge them into one case table under a heading such as "--- The range expression, an exclusion, or quotes around the whole cell hold the cell ---". [A]
- chrome-extension/core/ladder.js:22-27 and 212: quotes hold a cell's values in two ways. A whole quoted cell (`isWholeCellQuoted`) holds every value, dates and times included, while quotes inside text (`getQuoteMaskedRanges`, a masked range) hold numbers alone: `Said "2020-01-01" today, 12,345` gives a date stretch over the quoted date, and `Said "14:30" then 12,345` a time stretch over the quoted time (checked by running `classifyCell`). Adding the quote ranges to the ranges that hold dates and times (beside markup ranges and addresses) gives one rule and makes `isWholeCellQuoted` removable, but it changes which dates and times round and `docs/design.md` ("A markup range and an address each hold every value inside them"). [B]

## Steps not followed

- Section 4: the check subagent's prompt held the "needs no decision" list and the first paragraph of Categorize, but left out the two cleanups Categorize adds to the list's "Every caller works unchanged" condition, which section 3 gives a review and section 4 says to give the check "as section 3 gives them".

## Run

Agent: Claude Code. LLM: Claude Opus 5.5 (claude-opus-5-5), at the session's effort. Every subagent ran as the general-purpose type, with no model and no effort passed, so on the same LLM and effort.

Run start: 2026-12-20T17:39:05Z. Mode: full. Run label: asx. Branch: `refactor/asx-20261220`, from origin/main at 9eb26fc2. Not pushed, and no pull request opened (benchmark rule 1).

Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`. No file left for a next run.

## Commits

- 4f3237a3 refactor: tidy chrome-extension/app/model.js
- dbe65c4a refactor: list the max magnitude among the setters that publish nothing (review fix, model.js)
- a09296ce refactor: tidy chrome-extension/app/bus.js
- 5fdbc97f refactor: tidy chrome-extension/core/ladder.js
- 78deba2b refactor: state when the active table setters publish (check fix)

## Reviews and check

- model.js, round 1: BLOCK. Finding: `docs/design.md:82`, the new sentence on which model setters publish named two exceptions and left out the max magnitude (`setTableMaxMagnitude` publishes nothing, and the lens preview draws the redraw read's max magnitude); a defect in the branch's own changes, low severity. Nit, Group A, marked as lines that can stay: the model header did not say the two active-table setters publish only on a change. Fixed the defect in dbe65c4a.
- model.js, round 2 (same reviewer): APPROVE. The header nit returned, marked as lines that can stay.
- bus.js, round 1: APPROVE, no findings.
- ladder.js, round 1: APPROVE. Nit, Group A, marked as lines that can stay: `chrome-extension/tests/ladder-tests.js:409-410`, the comment above `leadingZeroIdentifiersAndExponents` now covers only the leading-zero half of its block; the dropped half is stated in the comment on `isMasked`.
- Check: three findings.
  1. `chrome-extension/app/model.js:8-10`, the new header said `setActiveTable` and `setActiveLensMetrics` always publish; a defect in the branch's own changes, must change. Fixed in 78deba2b.
  2. `chrome-extension/content.js` near line 958, the re-apply pass comment "Stores and publishes" drops "when the figures changed"; Group A, marked can stay.
  3. `chrome-extension/tests/ladder-tests.js:160`, the new group heading says "quotes around the whole cell" where the vocabulary term is "quoted cell"; Group A, marked can stay.

No defect on main came up, so no issue draft.

## Test suites

Last run, after the check fix on 78deba2b:

- `node chrome-extension/tests.js`: 6306 passed, 0 failed (6307 before the bus.js commit merged two case tables)
- `node js/tests.js`: 916 passed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed
- The reviewers also ran `scripts/check-vocab.sh` on each file's commits: passed.

## Issue drafts

None.

## Chat reply (step 5)

**chrome-extension/app/model.js**

- Group B: Whether the error state keeps its "has an error" flag. It is always the same as "the count is above zero", and only bug-report captures and tests read it. Removing it changes what a capture holds. Recommendation: remove it, and drop it from the capture's list of fields.
- Group B: Who may create a table's record in the model. Today any write to a table with no record creates one, so a write that arrives after a table was dropped brings back a half-empty record that the shape check never compares. Recommendation: only registration creates a record; every other write to an unregistered table does nothing.
- Group A 12, Group B 2.
- Judgement calls: the content script's two copies of the lens metrics reason now point to the comment above the model's lens metrics field, where that reason sits. In the re-apply pass comment, the fact that the observer collapses a burst into one pass stays, and the line on the sidebar's redraw read dropped, since the vocabulary already states it. The model header now says the model copies its three stored values both in and out, which the code does. The design document names the setters that publish nothing as values a redraw read's answer carries. The active-table setter moved above the lens metrics field it writes; nothing calls it before setup ends, so the order is safe.
- From the review: the design document sentence missed the max magnitude among the setters that publish nothing; fixed.

**chrome-extension/app/bus.js**

- Group B: The controller tests keep a second full copy of the topic list, with each topic's family and route and comments that repeat the bus's own. Every topic change edits both. Decide whether to delete the copy, since the bus tests already catch an unused topic or a bad family or route, or keep it as a deliberate change detector.
- Group B: The bus's depth guard on answering requests cannot fire in the real extension: a request always leaves its own context, so a loop between responders never raises one context's counter. Only a test fake reaches it. Decide whether to remove the guard and its test, which also simplifies the publish code and drops one error text, or keep it.
- Group B: A message's payload fields sit beside the topic name, so a payload with its own "topic" field would send the message to the wrong topic. No payload has one today. Decide whether to nest the payload under its own field, which changes tests that pin the current shape, or to reject such a payload with an error.
- Group A 9, Group B 3.
- Judgement calls: one helper now answers "does this context have Chrome's messaging" for publishing, requesting, and starting the listener. The merged test table for "nothing answers a request" checks that the answer arrives exactly once and empty in every case; the tab cases used to check less. The moved family check is worded like the route check beside it.

**chrome-extension/core/ladder.js**

- Group B: In a unit number in scientific notation, such as "1.2E+05tn", the exponent "05" rounds as a separate number, while a code comment says it stays as an identifier. Decide whether the exponent of such a number stays as written.
- Group B: The date finder returns nothing in place of an empty list, so the ladder guards against it twice. Returning an empty list removes the guards but changes a shared function's output that other callers and tests read.
- Group B: Quotes hold a cell's values in two ways. A whole quoted cell keeps every value, dates and times included, but quotes inside text keep only numbers: a quoted date or time inside a sentence still changes. One rule (quotes keep everything inside them) would also remove the separate whole-cell check, but it changes which dates and times change and the design document's rule.
- Group A 8, Group B 3.
- Judgement calls: the header sentence about where the ladder's bare names come from stayed as it was, since the number library defines "the number files" to include the settings file, so the finding was not true. The function that reads dates and times around markup ranges and addresses kept its name; the related names took the "markup or address" wording. The merged test table for whole-cell holds sits under its own new heading just before the stretch-position tests, and the test for an unknown exclusion reason moved under the same heading.
- Group A left unmade: the comment above the leading-zero and exponent tests now covers only its leading-zero half (the reviewer marked it as lines that can stay; the comment on the masking function holds the rest). The new test heading says "quotes around the whole cell" instead of "quoted cell" (the check marked it as lines that can stay).

**Across the branch (check)**

- Group A left unmade: the re-apply pass comment says it "stores and publishes" the lens metrics without "when the figures changed"; it points to the model comment that holds the condition (the check marked it as lines that can stay).

**Totals:** 3 files, Group A 29, Group B 8, 5 commits.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 23 min · 20.5M tokens · 95% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   1.6M    98%     1%
find                first  3     9 min   6.6M    94%     5%
action              first  3     6 min   6.0M    95%     4%
review              first  3     3 min   3.0M    92%     8%
check               first  1     1 min   1.5M    93%     6%
orchestrator agent  fixes  1     2 min   1.4M    98%     1%
review              fixes  1     <1 min  394k    98%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     20 min  18.7M   94%     5%
fixes  -     -     2 min   1.8M    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 229k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    262    7      77k               568k
chrome-extension/app/bus.js      337    4      91k               375k
chrome-extension/core/ladder.js  241    4      98k               405k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/app/model.js    262    12 A / 2 B  1.8M  1.9M    1.3M
chrome-extension/app/bus.js      337    9 A / 3 B   2.1M  1.5M    537k
chrome-extension/core/ladder.js  241    8 A / 3 B   2.7M  2.7M    1.1M
```

## Notes

- The model.js action subagent returned "Group A 10", while its findings file held 12 Group A lines; the commit made all 12 (checked against the diff). The counts above use the findings files.
- The model.js round 2 message to the reviewer first gave a wrong commit identifier and was corrected in a second message before the reviewer replied.

## Progress log

- Step 1: branch created. Step 2: find, action, and review ran for each of the three files, in order. Step 3: check ran. Step 4: cost report ran, exit 0. Step 5: reply above. Step 6: findings files deleted. Step 7: skipped (benchmark rule 1). Step 8: cost report above. Step 9: no files left.

Findings: A 29, B 8
