# Refactor skill benchmark session

- Agent: Claude Code
- LLM: Claude Opus 5.5 (claude-opus-5-5), for the orchestrator agent and every subagent (general-purpose type, no model or effort passed)
- Mode: full (run label `asx`)
- Branch: `refactor/asx-20261220`, from main at 3ea677e6, no upstream, not pushed
- Start time: 2026-12-20T00:29:21Z
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`

## Findings

### docs/private/asx-20261220-chrome-extension-app-model.js.md

- chrome-extension/app/model.js:8-9, header comment: "A publishing setter updates its field, then publishes the whole new value through DR_BUS" is false for two of the four publishing setters: `DR_BUS.publish('state:lensMetricsChanged', {})` (line 47) and `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {})` (line 70) publish an empty payload. Reword to "then publishes a state-change topic through DR_BUS" (only setTableSettings and recordError carry the new value). [A]
- chrome-extension/app/model.js:22-23: "The record is plain-value data, so the notice can cross to the extension's pages." is false: the lens metrics notice carries an empty payload (`DR_BUS.publish('state:lensMetricsChanged', {})`, line 47), so the record never crosses. Delete the sentence. [A]
- chrome-extension/app/model.js:19-22: the reason a redraw read stores the lens metrics without publishing and a re-apply pass publishes them is written in full here, again at chrome-extension/content.js:189-191 ("The answer already carries the lens metrics, so the responder stores them without publishing"), and again at chrome-extension/content.js:957-961 ("A re-apply pass sends no settings notice, so the model publishes the lens metrics notice"). The callers choose the `publishes` flag, so keep the reasons at the two call sites and cut the model's restatement to what the setter does: it publishes only when asked and only when the figures changed. [A]
- chrome-extension/app/model.js:39-41, getActiveLensMetrics: no product code reads it; only chrome-extension/tests/controller-tests.js calls it (lines 2509-2652). The stored figures serve only the change check in setActiveLensMetrics, so the copy on read exists for tests alone. Choose between dropping the export (tests check the lens metrics notice and the redraw read's answer instead) and keeping it as a test reader; dropping it removes an exported output. [B]
- chrome-extension/app/model.js:43, setActiveLensMetrics(metrics, publishes): a positional boolean flag whose meaning the call site does not show; chrome-extension/content.js:192 omits it and chrome-extension/content.js:964-965 passes a bare `true`. Splitting it into two named setters (store, and store-and-notify) changes the model's exported interface. [B]

### docs/private/asx-20261220-chrome-extension-app-bus.js.md

- chrome-extension/app/bus.js:76-78: the comment on `state:placementFault` says "the view" for the table pillbox view (a short label, against "Name the referent"), and "the table's index in the registry" where the placement fault row in docs/vocabulary.md says "the table's place in the registry". Write "the table pillbox view" and "the table's place in the registry". [A]
- docs/vocabulary.md, cross-context topic row: the rule "The event bus delivers it to the publishing context's own subscribers first, then to the other context" is false for a request topic, which is a cross-context topic; bus.js:270-273 holds "it never delivers to same-context subscribers the way publish() does", and `request()` (bus.js:280-288) calls the carrier alone. Narrow the sentence to a published one. [A]
- chrome-extension/app/bus.js:246-248 and docs/vocabulary.md, responder row: "A second registration throws where it is made" and "a second registration fails at that moment" hold only inside one context; `responders` (bus.js:252) is one map per context, so a second responder in another context registers with no error. Add "in the same context" to both. [A]
- chrome-extension/tests/controller-tests.js:257-258: "so the registry stays authoritative rather than aspirational" uses "registry" (the application model's list of tables) for the bus's topic list; line 199 and line 216 call the content script's state-change topics "reports" (a retired synonym of publish); line 275 calls the model's current values a "snapshot" (a plain-value copy of a table). Write "topic list", "state-change topics", and "current values". [A]
- chrome-extension/app/bus.js:117-121: the senderTabId comment names one reader of the sending tab's tab ID, "The sidebar compares it with its bound tab's tab ID", but the service worker reads it too: `meta.tabId === null &&` and `if (meta.tabId !== null ...) return 'no-capture'` (background.js:177-181) refuse a request from a tab, and `submitCapture(meta.tabId, ...)` (background.js:191) addresses a placement fault's capture. Name both readers, or drop the example and keep the reason. [A]
- chrome-extension/app/bus.js:166-167: "One Chrome send. onAnswer ... receives the responder's answer" is false for the call at bus.js:223, `sendThenAnswer((answered) => chrome.tabs.query(...), (tabs) => ...)`, a tab lookup whose callback receives the tab list. Reword to one Chrome call with a callback, and its callback's value. [A]
- chrome-extension/app/bus.js:197-200: "the service worker does, for the right-clicked tab" leaves out the service worker's capture pull, `DR_BUS.request('request:capture', withVersion, resolve, { tabId })` (background.js:76), whose tab ID is the sidebar's bound tab for a sidebar submit and the sending tab for a placement fault. Widen to "for the tab it acts on". [A]
- chrome-extension/app/bus.js:203-207: "returning quietly would leave a silent miss, a message sent that no context receives, with no error and no log row" states the silence three times. Cut to "returning quietly would send a message no context receives, with no error and no log row". [A]
- chrome-extension/tests/bus-tests.js:607-609: "request() sends only to a tab, never to its own context" is false; `'request:submitsOn': { family: REQUEST, route: ROUTE_EXTENSION_PAGES }` (bus.js:59) and `request:submitCapture` (bus.js:60) send to the extension's pages. Reword to "request() never delivers to its own context's subscribers". [A]
- chrome-extension/tests/bus-tests.js:572-573: the test name "one mechanism: the sidebar runs no tab-in-front lookup of its own" is false; sidebar.js:44 runs `tabsApi.query({ active: true, currentWindow: true }, ...)` with `tabsApi` set to `chrome.tabs` (sidebar.js:116), and the assertion matches only the literal text `chrome.tabs.query`. Remove the assertion, which checks no rule the code holds. [A]
- chrome-extension/tests/controller-tests.js:180-181: "and no topic falls outside the two families" is false; the next lines hold `KNOWN_FAMILIES = ['intent', 'state-change', 'request']`. Line 207 "Every moved topic" describes a past migration, and `WORKER_TOPICS` (line 210) holds the content script's seven topics beside the service worker's. Fix the comment and rename the constant to what it holds. [A]
- chrome-extension/app/bus.js:241 and :283: the same test `typeof chrome === 'undefined' || !chrome.runtime` appears in `publish()` and `request()`; the listener registration at :292 repeats it with more conditions. One helper, e.g. `hasRuntime()`, serves all three. [A]
- chrome-extension/tests/controller-tests.js:185-251 and chrome-extension/tests/bus-tests.js:147-161, 468-483: the topic list is pinned three ways in controller-tests (the sorted name list, `WORKER_TOPICS` with family and route, then single checks of the family of `intent:activateTable`, `intent:toggleTable`, and `request:applySettings` and the route of `request:applySettings`), and bus-tests checks every topic's family and route again. Merge into one case table, one row per topic with its family and route, under one test group. [A]
- chrome-extension/tests/bus-tests.js:555-592 and chrome-extension/tests/source-checks-tests.js:1781-1840, 568-575: the rule "no file outside the bus makes a raw Chrome send or registers a Chrome message listener" is split into single assertions across two test pieces (sidebar sends in bus-tests; service worker and content script sends in source-checks; listeners in both). bus-tests.js:523-528 repeats for `request:applySettings` the requester and responder source checks the loop at 577-584 runs for three other request topics. Merge each into one case table, file by forbidden call, and topic by requester and responder. [A]
- chrome-extension/app/bus.js:10-12 and docs/vocabulary.md, intent topic row: "A gesture: the user did something" and "A topic carrying what the user did" are false for intents the controller publishes itself: `DR_BUS.publish('intent:activateTable', { table: null, change: 'discarded' })` on a teardown (content.js:386), the same intent after a shape change (content.js:368), and `intent:toggleTable` from the menu click subscriber (content.js:170). Decide whether an intent is any request for the controller to change state (widen the definition) or a user gesture alone (have the controller write the model directly on a discard and a shape change). [B]
- chrome-extension/app/bus.js:155-158: the depth error reads "likely an unguarded reentrant publish cycle", and `withDepthGuard('responding to', ...)` (bus.js:311) throws the same text for a cycle between responders, which bus.js:308 says "never passes through publish()". Rewording the thrown text changes a failure path. [B]
- chrome-extension/app/bus.js:219-227: the tab-in-front fallback in `sendToTab` runs only when a caller passes no tab ID. Every production caller passes one (background.js:76, :223; sidebar.js:391, :508, :740), and the sidebar's is null only when its own identical lookup (sidebar.js:44) found no tab. Removing the fallback removes a duplicate lookup and its tests, and changes the edge case where the sidebar's lookup failed and the bus's would succeed. [B]

### docs/private/asx-20261220-chrome-extension-core-ladder.js.md

- chrome-extension/core/ladder.js:141 (readNumberCell doc comment): "a suffix" uses a retired synonym; the vocabulary row "magnitude suffix" lists "suffix (a magnitude suffix)" in its Not column. Write "a magnitude suffix". [A]
- chrome-extension/core/ladder.js:61-62, 89-94, 197-199, and `isHeld`/`heldRanges` at 73-75, 100-101: "held" ("a held range", "are held", "A value held stays as written") is a term of art for a value that stays as written, with no row in docs/vocabulary.md (the vocabulary writes "stays as written"; design.md line 54 writes "held back"). Decide whether to add a row for "held" or reword these comments to "stays as written" and keep the code names. [B]
- chrome-extension/core/ladder.js:121-122 (maskedRanges doc comment): "The identifier reader reads the text without its superscripts (see classifyCell)." restates the reason classifyCell's comment at 214-218 holds, and is incomplete: line 132 `getMonthDayMaskedRanges(textWithoutSuperscripts, dateTimeSpans)` also reads the text without superscripts. Cut the sentence; the parameter name and classifyCell's comment cover it. [A]
- chrome-extension/core/ladder.js:164-172 (isMasked comment): uses more words than its content needs; the first sentence "True when the match overlaps a masked range." restates the code, and the second exponent example "1.2E−05" adds no case. Tighten, keeping: an identifier's masked range is tested against the digits before the first "E" alone; a match holds an "E" only when toNumber reads the whole cell in scientific notation, where the identifier reader reads the exponent "05" as a leading-zero identifier; among words and with a superscript extractNumbersInText reads two numbers, so "05" stays an identifier; every other masked range is tested against the whole match. [A]
- chrome-extension/tests/ladder-tests.js:55-64 (classifyCell_unknownExclusionFailsClosed comment): wordier than its content ("today only ever returns", "classifyCell's ladder must fail closed (no stretch) ... instead of silently falling through and simplifying the cell", "(last declaration of a name wins in the same scope)"). Tighten, keeping: getExclusionReason returns 'first-row', 'first-column', or null today; classifyCell holds no stretch on any other non-null value; classifyCell calls it as a bare name, so the stub lives in an isolated scope built from the number reader, the number files, and the ladder, declared after the real one so it wins. [A]
- chrome-extension/core/ladder.js:143-148 and 229-231: two conditions lead to the same read. classifyCell calls `extractNumbersInText(text)` when the cell holds a date or time, and readNumberCell's first line returns `extractNumbersInText(text)` when `hasSuperscript`. Merge into one condition in classifyCell (`dateTimeSpans.length > 0 || hasSuperscript`), move the superscript comment beside it, and drop `hasSuperscript` from readNumberCell's input. Same result for every cell; readNumberCell has no caller outside classifyCell and no test calls it. [A]
- chrome-extension/core/ladder.js:208, 212: `trimmedText` is read once, by `isWholeCellQuoted(trimmedText)`. Inline `text.trim()` there. [A]

### Review and check files

- docs/private/asx-20261220-chrome-extension-app-model.js.review.md, round 1, finding 1: `chrome-extension/app/model.js:19-20`. Severity: nit. Kind: Group A. Lines can stay as they are. The new comment "The setter publishes the lens metrics notice only when its caller asks and the figures changed." restates `if (publishes && changed)` on line 43. Left unmade: the reviewer marked it as one that can stay.
- docs/private/asx-20261220-chrome-extension-app-bus.js.review.md, round 1, finding 1: `chrome-extension/tests/bus-tests.js`, `CONTEXT_SOURCES`, the comment above `['the worker', bgSrc]`. Severity: nit. Kind: Group A. The lines can stay as they are. The comment gives the reason for one of the three raw-call checks on the worker but sits on the row all three checks read. Left unmade: the comment states that it covers the worker's own send to extension pages, so it does not read as the reason for the other two checks.
- docs/private/asx-20261220-chrome-extension-app-bus.js.review.md, round 1, finding 2: `chrome-extension/tests/bus-tests.js`, `TOPIC_CASES`, the comment above `['intent:activateTable', 'intent', null]`. Severity: nit. Kind: Group A. The lines can stay as they are. The comment describes `intent:toggleTable` alone but sits above the `intent:activateTable` row too. Made: the comment now sits above the `intent:toggleTable` row (commit 68b0430e).
- docs/private/asx-20261220-chrome-extension-core-ladder.js.review.md, round 1, finding 1: `chrome-extension/tests/ladder-tests.js:55-60`, nit, Group A (the lines can stay as they are). In the new test comment, "declared after the real one so it wins" grammatically describes the ladder, not the stub. Made (commit 7bdab123).
- docs/private/asx-20261220-check.review.md, finding 1: `chrome-extension/tests/source-checks-tests.js`, the heading `// --- The sidebar subscribes instead of listening ---` over `sidebarSubscribesThroughBus`. Kind: Group A. Mark: lines can stay as they are. The branch moved the "no `chrome.runtime.onMessage` listener of its own" assertion into the `RAW_CHROME_CALLS` table in `chrome-extension/tests/bus-tests.js`, so "instead of listening" names a check this group no longer runs. Fix pass: left as is, because it is marked as one whose lines can stay: the heading states a true fact about the sidebar, and the moved assertion still runs in `oneMechanismRemains`.

## Steps not followed

None.

## Progress by step

- Step 1: branch `refactor/asx-20261220` created from main at 3ea677e6, no upstream.
- Step 2, `chrome-extension/app/model.js`: find returned Group A 3, Group B 2. Action committed `ec7b1284`. Review round 1: APPROVE (defects in branch 0, defects on main 0, Group A 1 marked as able to stay, Group B 0). Fix pass: no change, so no further round.
- Step 2, `chrome-extension/app/bus.js`: find returned Group A 14, Group B 3. Action committed `718fd287`. Review round 1: APPROVE (defects in branch 0, defects on main 0, Group A 2 both marked as able to stay, Group B 0). Fix pass committed `68b0430e`. Review round 2: APPROVE, no findings.
- Step 2, `chrome-extension/core/ladder.js`: find returned Group A 6, Group B 1. Action committed `b30d7e3d`. Review round 1: APPROVE (defects in branch 0, defects on main 0, Group A 1 marked as able to stay, Group B 0). Fix pass committed `7bdab123`. Review round 2: APPROVE, no findings.
- Step 3, check: defects in branch 0, defects on main 0, Group A 1 (marked: lines can stay), Group B 0. Fix pass: no change.
- Step 4: cost report kept (below).
- Step 5: findings and review files read; chat reply below.
- Step 6: findings and review files deleted.
- Step 7: skipped under benchmark rule 1 (no push, no pull request).
- Step 8: cost report below.
- Step 9: not needed; the input held 3 files, within the batch of 10.

## Commits

| Commit | Subject |
| --- | --- |
| ec7b1284 | refactor: tighten comments in chrome-extension/app/model.js |
| 718fd287 | refactor: tighten chrome-extension/app/bus.js and its tests |
| 68b0430e | refactor: place the toggle comment beside its row in the bus tests |
| b30d7e3d | refactor: tighten chrome-extension/core/ladder.js |
| 7bdab123 | refactor: clarify the stub comment in the unknown-exclusion ladder test |

## Reviews

| Review | Round | Verdict | Findings |
| --- | --- | --- | --- |
| review chrome-extension/app/model.js | 1 | APPROVE | Group A 1 (can stay, left unmade); no defects; no Group B |
| review chrome-extension/app/bus.js | 1 | APPROVE | Group A 2 (both marked can stay; one made, one left unmade); no defects; no Group B |
| review chrome-extension/app/bus.js | 2 | APPROVE | none |
| review chrome-extension/core/ladder.js | 1 | APPROVE | Group A 1 (can stay; made); no defects; no Group B |
| review chrome-extension/core/ladder.js | 2 | APPROVE | none |
| check | 1 | (no verdict by design) | Group A 1 (can stay, left unmade); no defects; no Group B |

The finding text of each review is under `## Findings` above.

## Test suites

Run by the review subagents at each round (as their review files state) and by the orchestrator agent on the final branch head 7bdab123:

- `node chrome-extension/tests.js`: 6310 passed, 0 failed (the model.js review at ec7b1284 saw 6307 passed, 0 failed, before the bus commit added tests).
- `node js/tests.js`: 916 passed, 0 failed.
- `node js/doc-tests.js`: 92 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed.
- `node scripts/build-sheets.js --check`: passed (exit 0).
- `node scripts/comment-pointers.js --check` (reviews): passed, 58 pointers to 39 comments.
- `scripts/check-vocab.sh` over the bus commits (bus review): passed.

## Issue drafts

None. No review or the check found a defect on main.

## Chat reply (step 5)

**chrome-extension/app/model.js**
- Group B: The model has a reader for the active table's lens metrics that only tests use. The choice is to drop it, so tests check the notice and the sidebar's answer instead, or keep it as a test-only reader. Dropping it removes something other code could call.
- Group B: The setter for lens metrics takes a bare true/false flag for "also send the notice", and the call sites do not show what the flag means. Splitting it into two named setters would make the calls readable but changes the model's interface.
- Group A 3, Group B 2.
- Judgement calls: the header comment now says each publishing setter sends a state-change topic, without listing which ones carry the new value. Two overlapping findings on the lens metrics comment became one rewrite; the reasons stay at the two call sites in the content script. A controller test heading that says the settings setter "publishes the whole new value" stayed, because it is true for that setter.
- Left unmade from the review: a Group A nit that one comment restates its condition; the reviewer marked it as fine to keep.

**chrome-extension/app/bus.js**
- Group B: The vocabulary and the bus describe an intent topic as "what the user did", but the controller also publishes intents itself (on a table teardown, after a shape change, and from the menu click). The choice is to widen the definition to "any request for the controller to change state", or to have the controller write the model directly in those cases.
- Group B: The error the bus throws for a runaway loop says "publish cycle", but the same error fires for a loop between responders, which never publishes. Rewording it changes a failure message.
- Group B: When a caller sends to "a tab" without naming one, the bus looks up the tab in front itself. Every real caller names a tab, and the sidebar already does the same lookup. Removing the bus's fallback removes duplicate code and its tests, but changes the rare case where the sidebar's lookup failed and the bus's would have worked.
- Group A 14, Group B 3.
- Judgement calls: the comment about who reads the sending tab's number now names both the sidebar and the service worker as readers. The comment on the one Chrome call keeps the send case beside the general rule. The "no raw Chrome send" tests now check every call in every context as one grid, which adds one check no earlier test made (the content script makes no raw tab send). The "sidebar does not publish the settings apply" test stayed in its own group. The topic list's case table now lives with the bus tests; the controller tests keep only the unknown-topic check, and the two general rules about families and routes stay as one check.
- Left unmade from the review: a Group A nit that a comment in the test table sits on a row that three checks share; the action subagent judged it already says which check it covers.
- Left unmade from the check: a Group A nit that a sidebar test heading, "subscribes instead of listening", names a check that moved to the bus tests; the heading is still true and the moved check still runs.

**chrome-extension/core/ladder.js**
- Group B: The ladder's comments and code call a value that stays as written "held", a word with no row in the vocabulary. The choice is to add a "held" row, or to reword the comments to "stays as written" and keep the code names.
- Group A 6, Group B 1.
- Judgement calls: when the superscript comment moved into the main classification function, its last clause now says the masked ranges hold each superscript span. The number-cell reader's description now says it reads a cell with no date, time, or superscript. In the scientific-notation comment, a second example with a minus sign was dropped as adding no case.

**Totals:** Group A 23, Group B 6 across 3 files; reviews and the check added no Group B finding and found no defect.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 28 min · 19.7M tokens · 95% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   827k    98%     1%
find                first  3     9 min   6.1M    94%     5%
action              first  3     7 min   5.5M    95%     5%
review              first  3     3 min   2.4M    90%     9%
check               first  1     1 min   1.2M    92%     7%
orchestrator agent  fixes  1     4 min   1.6M    99%     1%
action              fixes  3     1 min   1.0M    99%     1%
review              fixes  2     1 min   717k    99%     1%
check               fixes  1     <1 min  200k    99%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     22 min  16.1M   94%     6%
fixes  -     -     6 min   3.6M    99%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 230k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    260    3      78k               238k
chrome-extension/app/bus.js      339    2      85k               174k
chrome-extension/core/ladder.js  232    2      91k               186k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/app/model.js    260    3 A / 2 B   1.5M  916k    499k
chrome-extension/app/bus.js      339    14 A / 3 B  2.3M  3.1M    1.2M
chrome-extension/core/ladder.js  232    6 A / 1 B   2.2M  1.5M    670k
```

Findings: A 23, B 6
