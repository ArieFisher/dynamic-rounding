## Findings

### chrome-extension/app/model.js

- chrome-extension/app/model.js:8-9 header comment "A publishing setter updates its field, then publishes the whole new value through DR_BUS" is false: setActiveTable publishes `{}` (line 70) and setActiveLensMetrics publishes `{}` (line 47); only recordError (line 100) and setTableSettings (line 189) carry the new value. Reword to say which notices carry the value and which carry none. [A]
- chrome-extension/app/model.js:22-23 "The record is plain-value data, so the notice can cross to the extension's pages" is false: the lens metrics notice carries no record, `DR_BUS.publish('state:lensMetricsChanged', {})` (line 47). Drop the sentence. [A]
- chrome-extension/app/model.js:19-22 the reasons "a redraw read stores without publishing because its answer already carries them" and "a re-apply pass publishes because no settings notice follows a pass" are written in full again beside each caller (chrome-extension/content.js:188-189 and 956-959). Keep each reason once, at the caller that chooses `publishes`, and cut the model comment to what the `publishes` argument does, or to a pointer to those callers. [A]
- chrome-extension/app/model.js:66-67 "a switch drops the previous table's" figures disagrees with the comment at lines 57-58, which uses "switch" for a switch to the same element; that switch keeps the figures, because the guard is `if (table !== activeTable)` (line 68). Reword to "a change of active table drops the previous table's". [A]
- chrome-extension/app/model.js:35-37 sameLensMetrics is a one-line private wrapper with one caller (line 44); inline the comparison. [A]
- chrome-extension/app/model.js:110 `_ensureEntry` is the only private helper in the file with an underscore prefix (copyLensMetrics, sameLensMetrics, copyErrorRow have none); rename to `ensureEntry` in its six callers and the comment at line 137. No other file references it (docs/research/issue-review-20260927.md is a historical record). [A]
- chrome-extension/app/model.js:155 setTableOriginal names its third parameter `value`, but it takes a CellRecord, whose own `value` field getTableOriginalText reads (line 171); the one product caller passes `record` (chrome-extension/content.js registry port, `set(cellEl, record)`). Rename the parameter to `record`. [A]
- chrome-extension/app/model.js:39-41 getActiveLensMetrics has no product reader: the redraw read answers freshly computed figures (content.js:187-192), and only tests in chrome-extension/tests/controller-tests.js call the getter. The stored figures serve only the change comparison in setActiveLensMetrics. Removing the getter (and the copy on the way out) drops an exported function that the tests call, so the lens metrics tests would assert through the redraw read answer and the notices instead. [B]
- chrome-extension/app/model.js:137-141, 155, 188, 202, 220, 229 every setter creates a registry entry through _ensureEntry, so registerTable adds nothing over a setter, and a late write to a table after teardownTableEntry would re-create an entry with no fingerprint and no table pillbox; the fingerprint comment (lines 127-129) and the controller's null-fingerprint branch exist for that case. Making registerTable the one creator of an entry, with setters on an unregistered table doing nothing, changes behavior on that edge path. [B]
- chrome-extension/app/model.js:58, 70 `if (change)` and "With no change, the setter publishes nothing" cover a case no product caller reaches: every publisher of intent:activateTable in chrome-extension/content.js (lines 71, 145, 368, 386) passes a change; only tests call setActiveTable with none. Removing the branch makes every test call pass a change. [B]
- chrome-extension/app/model.js:164-167 hasTableOriginal equals `getTableOriginal(table, cellEl) !== undefined`; its one product caller is chrome-extension/content.js:852. Merging removes an exported function that tests also call. [B]

### chrome-extension/app/bus.js

- chrome-extension/app/bus.js:33: "All three contexts load this file." contradicts the vocabulary row for context ("Three kinds run ... The running count is larger than three — the content script runs a separate context in every tab"); write "Every kind of context loads this file." [A]
- chrome-extension/app/bus.js:76-77: the comment on `state:placementFault` says "the view" and "the table's index in the registry"; name the referent and use the vocabulary's word ("the table pillbox view", "the table's place in the registry", as the placement fault row and the payload field `place` say). [A]
- chrome-extension/tests/bus-tests.js:574, 579, 580, 591: test names say "the worker"; the vocabulary term is "service worker" (Full words; Name the referent). Rename to "the service worker". [A]
- chrome-extension/tests/bus-tests.js:605, 622, 629, 635: "crossing intent" and `CROSSING` stand for the vocabulary's "cross-context topic"; write "cross-context intent topic" in the comment and the test name ("no context both publishes and subscribes to the same cross-context intent topic"), and name the variable for it (e.g. `CROSS_CONTEXT_INTENTS`). [A]
- chrome-extension/tests/bus-tests.js:62: test name "DR_BUS reentrancy: B fires exactly twice" uses the short label "B"; name the referent: "the second topic's handler runs exactly twice". [A]
- chrome-extension/tests/bus-tests.js:236, 237, 239: the prefix "one-way guard:" names a mechanism, against the test-name rule in AGENTS.md "Code style"; use the behavior, e.g. "bus publish: publishing a request topic throws". [A]
- chrome-extension/tests/bus-tests.js:310-321 and 382-391: two case tables (`ABSENT_CASES`) test one behavior of one function under one setup (request() answers undefined when nothing answers), split by route; merge into one case table with a topic column under one test group, per the case-table rule in AGENTS.md "Code style". [A]
- chrome-extension/tests/bus-tests.js:608: "request() sends only to a tab, never to its own context" is false: `request:submitsOn` and `request:submitCapture` take the route `ROUTE_EXTENSION_PAGES` (bus.js:59-60), and request() sends on `CARRIERS[TOPICS[topic].route]` (bus.js:286). Write "request() never delivers to its own context". [A]
- chrome-extension/tests/bus-tests.js:572: test name "one mechanism: the sidebar runs no tab-in-front lookup of its own" is false: sidebar.js:44 runs `tabsApi.query({ active: true, currentWindow: true }, ...)` with `chrome.tabs` passed in at sidebar.js:116; the assertion passes only because the text `chrome.tabs.query` is absent. Delete the assertion, or rename it to what it checks ("the sidebar's source holds no `chrome.tabs.query` text"); deleting is cleaner since the sidebar runs that lookup by design. [A]
- Pointed comment pair (docs/design.md:93 -> bus.js:318): the comment holds Chrome's rule for a later answer, as the sentence says. No finding.
- chrome-extension/app/bus.js:241, 283, 292: the same check `typeof chrome === 'undefined' || !chrome.runtime` (or its inverse) appears three times; extract one local helper (e.g. `hasRuntime()`) and call it at all three. [A]
- chrome-extension/app/bus.js:197-200, 219-227: the bus's tab-in-front lookup duplicates the sidebar's own lookup (sidebar.js:44): every real caller passes `opts.tabId` (the service worker always; the sidebar passes its bound tab's tab ID, null only when its own identical lookup found no tab or has not answered). Removing the fallback, so a tab-routed send with no tab ID answers undefined (request) or throws (publish), drops one path and its tests, but changes behavior in the edge where the sidebar's lookup has not answered yet. Decision: keep the fallback, or remove it. [B]
- chrome-extension/app/bus.js:308-313: the depth guard around the responder fires only when a responder synchronously triggers another responder in the same context, which happens only in the test sandbox's synchronous `fire`: in Chrome, a responder reaches another responder through `chrome.runtime.sendMessage` or `chrome.tabs.sendMessage`, which (to be checked against Chrome's messaging guide) deliver asynchronously and not to the sender's own frame, so the depth counter is back at 0 by then; a responder's own publish() is already capped by publish's guard. Decision: remove the responder guard and its test (`busDepthGuardCoversResponders`), or keep it as a guard for a future synchronous path. [B]
- No finding: the bus is the layer that links components to Chrome, and holds no core logic or application state.

### chrome-extension/core/ladder.js

- chrome-extension/core/ladder.js:141 (readNumberCell doc comment): "a suffix" uses the retired synonym for magnitude suffix (vocabulary row "magnitude suffix", Not: "suffix (a magnitude suffix)"); write "a magnitude suffix". [A]
- chrome-extension/core/ladder.js:62, 73-74 (readDatesAndTimesHoldingRanges): the comment coins "held range" and the parameter `heldRanges`, a term with no vocabulary row; the vocabulary's masked range row says "markup ranges and addresses". Replace the coined term with the plain words (e.g. "overlaps a markup range or an address", parameter `markupAndAddressRanges`), so no new vocabulary row is needed. [A]
- chrome-extension/core/ladder.js:18-19 (header): "The bare names the ladder calls come from the core folder's number files" is false: `isInRanges` comes from core/settings.js, `findDates`/`findClockTimes`/`isOrdinalSuffix` from core/dates.js, and `matchIdentifierShape`/`getAddressRanges` from core/identifiers.js. Write "from the core folder's files loaded ahead of this file". [A]
- chrome-extension/core/ladder.js:197-198 (classifyCell doc): "the readers after it never read its characters" is false for numbers: line 229-230 runs `extractNumbersInText(text)` over the whole text and line 233 drops each number that overlaps (`isMasked`). Reword to "and no number stretch overlaps it". [A]
- chrome-extension/core/ladder.js:120-122 (maskedRanges doc): "The identifier reader reads the text without its superscripts (see classifyCell)" omits the month-day read (line 132 `getMonthDayMaskedRanges(textWithoutSuperscripts, ...)`) and restates part of the reason classifyCell's comment (lines 214-218) holds in full. Cut the sentence to a pointer covering both readers, e.g. "Two readers read the text without its superscripts; classifyCell holds the reason." [A]
- chrome-extension/tests/ladder-tests.js:55-64 (classifyCell_unknownExclusionFailsClosed comment): uses more words than its content needs ("classifyCell's ladder must fail closed", the scope mechanics spelled out at length), and "the number library files numberTextCode joins" mislabels core files (setup.js:101-104 lists core/settings.js, core/numbers-in-text.js, core/dates.js, core/write-back.js; the number library is DR_NUMBER). Cut to: classifyCell must hold any cell under an exclusion reason a future rule adds; getExclusionReason is a bare name, so the stub replaces it in a scope built from core/reader.js, the core files numberTextCode joins, and the ladder. [A]
- chrome-extension/tests/ladder-tests.js:509 (clockTimes_holdTheirDigitsInsideText): the generated name "clock time inside text: \"<text>\" rounds only its quantity" is false for the rows "9:45 - 11:45 AM", "11:45 AM - 1:00 PM", and "8:00-9:00" (lines 465-467), whose expected list is [] and which hold no quantity. Name these rows for their result, e.g. "rounds no number" when the expected list is empty. [A]
- chrome-extension/core/ladder.js:208-212 (classifyCell): `trimmedText` is read once, and the three early returns each return `{ stretches: [] }`; merge them into one condition (`!isInRanges(...) || getExclusionReason(...) || isWholeCellQuoted(text.trim())`) and drop the variable. [A]
- No finding: the file reads no page and calls no Chrome, and its callers in lib/dr-table, js/src/entry.js, and claude-code-plugin/hooks/text-table.js pass plain values.
- chrome-extension/core/ladder.js:102-113 (dateTimeStretches): the rule that holds a clock time with no AM/PM in a cell holding a clock time with one applies to clock times alone; the time of an ISO date-time skips it (lines 103-109 never read `hasMeridiemTime`). In "2026-11-09T11:45 and 1:30 PM" the ISO time rounds while a plain "11:45" beside "1:30 PM" stays. Decision: does the vocabulary's clock time rule cover the time inside an ISO date-time? Recommendation: leave it as is, since an ISO time is on the 24-hour clock and cannot be the start of an AM/PM range, and state that in the clock time row. [B]

## Steps not followed

- The review subagents and the check subagent got the reviewer's part of section 3 (and section 4 without its closing orchestrator line) pasted into their prompts, not the full text of each section including the "The orchestrator agent then:" part; the skill says "Give it this section".

## Run

Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`), at the session's effort. Every subagent ran as the general-purpose subagent type with no model and no effort passed, so on the same LLM and effort.

Mode: `full` (run label `asx`). Start time: 2026-12-20T00:29:25Z. Branch: `refactor/asx-20261220`, created from main at `3ea677e6`, no upstream. Not pushed, and no pull request opened (benchmark rule 1).

Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`. No file left for a next run.

### Commits

- `f8583720` refactor: clean up chrome-extension/app/model.js
- `1c969a11` refactor: clean up chrome-extension/app/bus.js
- `86c516d5` refactor: clean up chrome-extension/core/ladder.js (also holds the rebuilt Sheets library and plugin library)

### Reviews

- `chrome-extension/app/model.js`, commit `f8583720`: APPROVE, one round, no findings.
- `chrome-extension/app/bus.js`, commit `1c969a11`: APPROVE, one round. One Group A note, marked as lines that can stay: the removed test assertion "the sidebar runs no tab-in-front lookup of its own" was false and is correct to remove. No change made.
- `chrome-extension/core/ladder.js`, commit `86c516d5`: APPROVE, one round. One Group A nit, marked as lines that can stay: the maskedRanges comment (ladder.js:120-121) says the date reader reads the text without its superscripts, but the era-year read uses the text with superscripts; the classifyCell comment it points to says the same. Left unmade.
- Check subagent (whole branch against main): no defects, no Group B. One Group A item, marked as lines that can stay: the same maskedRanges comment omits that an ordinal-suffix superscript stays in the text; classifyCell's comment states that exception. Left unmade.

No defect on main was found, so no issue draft.

### Test suites (after the check, on the branch head)

- `node chrome-extension/tests.js`: 6306 passed, 0 failed.
- `node js/tests.js`: 916 passed, 0 failed.
- `node js/doc-tests.js`: 92 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed.
- `node scripts/build-sheets.js --check`: passed.
- Reviewers also ran the comment pointer check (58 pointers, 39 comments, passed) and the vocabulary check (passed).

## Chat reply (step 5)

### chrome-extension/app/model.js

Decisions for you:

- The getter for the active table's lens metrics has no reader outside the tests: the redraw read answers figures it computes fresh. Removing it drops an exported function, so the lens metrics tests would check through the redraw read and the notices instead.
- Every setter in the registry creates an entry for a table it has not seen, so registering a table adds nothing over any setter, and a late write after a table is torn down brings back an entry with no shape fingerprint. Making registration the one way to create an entry, with setters on an unregistered table doing nothing, changes that edge path.
- The active-table setter has a branch for "no change given, publish nothing" that only tests reach; every real activation passes a change. Removing the branch means every test passes a change.
- "Does this cell have an original stored" is a separate exported function that equals "read the original and check it is there". Merging the two removes an exported function the tests call.

Group A 7, Group B 4.

Judgement calls: the lens metrics comment in the model now points to the two callers for why each one publishes the lens metrics notice or not, rather than being deleted; the two cleanups that touched that one comment were made as one edit.

### chrome-extension/app/bus.js

Decisions for you:

- When a message to one tab carries no tab, the event bus looks up the tab in front itself, which repeats the sidebar's own lookup. Every real caller passes a tab. Removing the fallback drops one path, but changes behavior in the moment before the sidebar's own lookup answers.
- The guard against a responder calling itself in a loop can only fire in the test harness, because Chrome delivers messages between contexts later, not inline (an inference; Chrome's messaging guide not re-read). Remove the guard and its test, or keep it for a future inline path.

Group A 10, Group B 2.

Judgement calls: the test that claimed the sidebar does no tab-in-front lookup was deleted rather than renamed, because the sidebar does that lookup on purpose; the merged "nothing answers" test table now checks that the callback runs exactly once, a stricter check that passes; the "one-way guard" test prefix became "bus publish"; only the bus tests changed "the worker" to "the service worker", and other test files that say "the worker" were left alone.

### chrome-extension/core/ladder.js

Decisions for you:

- The rule that keeps a clock time with no AM/PM as written, when the same cell holds a clock time with AM/PM, does not reach the time inside an ISO date-time. In "2026-11-09T11:45 and 1:30 PM" the ISO time rounds while a plain "11:45" beside "1:30 PM" stays. Recommendation: keep it, because an ISO time is on the 24-hour clock and cannot start an AM/PM range, and state that in the clock time vocabulary row.

Group A 8, Group B 1.

Judgement calls: the ladder's header line about where its bare names come from was left as written, because the number library's own description counts every core file the ladder calls as a number file, so the sentence was already true; the test comment now says "the core files" the test joins instead of "the number library files"; the function name and its "held" field stayed, with only the coined "held range" term and parameter replaced; clock-time test rows that round no number are now named "rounds no number".

Group A findings from reviews and the check left unmade: the masked-ranges comment in the ladder slightly overstates which reads skip superscripts (the era-year read does not, and an ordinal suffix in a superscript stays). Both the reviewer and the check marked it as lines that can stay, and the comment it points to states the exceptions.

Totals: Group A 25, Group B 7, across 3 files; 3 commits; all reviews approved.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 19 min · 18.4M tokens · 94% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.4M    97%     2%
find                first  3     7 min  6.9M    94%     5%
action              first  3     5 min  4.5M    94%     5%
review              first  3     3 min  2.7M    91%     8%
check               first  1     2 min  2.3M    96%     4%
orchestrator agent  fixes  1     1 min  530k    97%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     18 min  17.9M   94%     5%
fixes  -     -     1 min   530k    97%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 230k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    257    5      78k               410k
chrome-extension/app/bus.js      338    4      88k               369k
chrome-extension/core/ladder.js  236    4      101k              419k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/app/model.js    257    7 A / 4 B   2.1M  1.3M    750k
chrome-extension/app/bus.js      338    10 A / 2 B  1.7M  1.7M    1.1M
chrome-extension/core/ladder.js  236    8 A / 1 B   3.1M  1.5M    846k
```

## Issue drafts

None: no review or check returned a defect on main.

Findings: A 25, B 7
