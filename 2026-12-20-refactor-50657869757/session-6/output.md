# Refactor skill benchmark session

## Findings

From `docs/private/asx-20261220-chrome-extension-app-model.js.md`:

- chrome-extension/app/model.js:8-9: the header says "A publishing setter updates its field, then publishes the whole new value through DR_BUS", which is false: setActiveTable publishes `{}` (line 70, `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {})`) and setActiveLensMetrics publishes `{}` (line 47). Reword to "A publishing setter updates its field, then publishes its state-change topic through DR_BUS." [A]
- chrome-extension/app/model.js:19-23: the lens metrics block comment restates the reason content.js already holds beside each caller (content.js:189-190 for the redraw read, content.js:958-961 for the re-apply pass) and the lens metrics notice row in docs/vocabulary.md; it also makes events the subject of an action verb ("A redraw read stores", "A re-apply pass stores"), against Writing style; and its last sentence, "The record is plain-value data, so the notice can cross to the extension's pages", is false: line 47 publishes an empty payload, so the record never crosses. Replace the block with one pointer line: "Each caller passes publishes; the lens metrics notice row in docs/vocabulary.md holds when the model publishes." [A]
- chrome-extension/app/model.js:66-67: "a switch drops the previous table's" disagrees with line 68 (`if (table !== activeTable) activeLensMetrics = null;`), which drops the figures only when the element differs, and with line 57, which says a switch can land on the same element. Reword to "The figures belong to the active table alone, so a new active element drops the previous one's." Keep line 57's sentence: content.js:21 and content.js:331 point to the comment above setActiveTable for it. [A]
- chrome-extension/app/model.js:58: "With no change, the setter publishes nothing." repeats line 70 (`if (change) DR_BUS.publish(...)`). Cut it. [A]
- chrome-extension/app/model.js:206: "True for a table whose settings the lens choice or a write has set." repeats the settings field comment at line 119 ("null until the lens choice or the first write") and the code at line 209. Cut it. [A]
- chrome-extension/app/model.js:155: setTableOriginal's third parameter is named `value` but holds a CellRecord (its one caller, registryOriginalsPort at content.js:468, passes `record`); "value" is the vocabulary term for the number to round. Rename the parameter to `record`. [A]
- chrome-extension/app/model.js:110, 137, 140, 156, 188, 202, 220, 229: `_ensureEntry` is the only private function in the closure with an underscore prefix (copyLensMetrics, sameLensMetrics, copyErrorRow have none). Rename to `ensureEntry` in every use and in the comment at line 137. The only other mention, docs/research/issue-review-20260927.md:1575, is a historical record and stays. [A]
- chrome-extension/app/model.js:39-41: getActiveLensMetrics has no reader outside the tests (nine asserts in chrome-extension/tests/controller-tests.js, e.g. line 2509); the model reads the stored figures only for the change test at line 44. Choice: remove the exported getter and assert through the redraw read's answer, or keep it as the tests' view of the model. [B]
- chrome-extension/app/model.js:70: the `if (change)` branch serves tests alone. Every production publisher of intent:activateTable passes a change (content.js:71, 145, 368, 386), while about 40 test sites call setActiveTable(table) or publish the intent with no change. Choice: make the change required and update the tests, or keep the silent setter path for tests. [B]
- chrome-extension/app/model.js:137-138 (and every setter that calls _ensureEntry): a setter on an unregistered table creates a registry entry, so hasTable reads true for a table that never passed the data test and holds no shape fingerprint or table pillbox; the fingerprint comment at lines 127-129 depends on this. Every production writer in content.js targets a registered table, and the tests rely on the implicit entry (e.g. `{ tagName: 'TABLE' }` tables in controller-tests.js:386, 415). Choice: make setters write only to a registered entry and update the tests, or keep implicit creation. [B]

From `docs/private/asx-20261220-chrome-extension-app-bus.js.md`:

- chrome-extension/app/bus.js:166-167: the comment on sendThenAnswer says onAnswer receives "the responder's answer", but sendToTab also runs the tab-in-front lookup through it (line 223, `chrome.tabs.query`), whose callback value is the tab list. Reword to the callback's value, or undefined when the call throws. [A]
- chrome-extension/app/bus.js:117-121: the senderTabId comment names the sidebar as the one reader of the tab ID, but the service worker reads meta.tabId too (background.js:177, 181, 190-191: it rejects requests from a content script and addresses a placement fault's capture to the sending tab). Name both readers, or drop the reader sentence and keep the reason. [A]
- chrome-extension/app/bus.js:33-36: the header restates the load lists that manifest.json (lines 43-47), sidebar.html (line 471), and background.js (line 3) hold, and its reason is not what forces the order: app/model.js calls DR_BUS only inside functions (model.js:44, 66, 96, 185), while content.js subscribes at load (content.js:22). Cut the restated lists and keep one sentence: each context loads this file before any file that subscribes at load. [A]
- chrome-extension/app/bus.js:76-78: "A table pillbox the view drew wrong" and "the table's index in the registry" differ from the vocabulary's placement fault row ("which the view publishes when a placement check fails", "the table's place in the registry", and the payload field is `place`); "the view" also leaves the referent unnamed among three views. Reword to "A failed placement check, which the table pillbox view publishes: { code, place }, the fault code and the table's place in the registry." [A]
- chrome-extension/app/bus.js:205, 279: "requester" names the caller of request(), while the header (line 16-17), line 305, and the vocabulary's request topic row call it the publisher. Use one term. [A]
- chrome-extension/app/bus.js:241, 283: publish() and request() each repeat the check `typeof chrome === 'undefined' || !chrome.runtime`; one small helper serves both. [A]
- chrome-extension/app/bus.js:262-263, 281-282: respond() and request() each call assertKnownTopic then assertRequestFamily; fold the known-topic check into assertRequestFamily so each caller makes one call. [A]
- chrome-extension/tests/bus-tests.js:606-608: the comment says "request() sends only to a tab, never to its own context", but request() sends on the topic's route (bus.js:286), and request:submitsOn and request:submitCapture take the extension-pages route (bus.js:59-60). Keep "never to its own context" and drop "only to a tab". [A]
- chrome-extension/tests/bus-tests.js:574, 579-580, 591: test names say "the worker"; the vocabulary term is "service worker". [A]
- chrome-extension/tests/bus-tests.js:310-323 and 382-391: two case tables check one behavior of request() (a request nothing answers reaches its callback with undefined) under one setup; merge them into one table with a topic column under one test group, per the test rule in AGENTS.md "Code style". [A]
- chrome-extension/tests/bus-tests.js:613-621: the content script's source in the one-direction scan is a hand list of three files that omits toast-view.js, which the manifest loads into the same scope (manifest.json:46); use contentScriptBundle from setup.js, built from the manifest, and correct the comment that lists the files. [A]
- chrome-extension/tests/bus-tests.js:126-127, 524, 562-563, 619-620: sidebar.js and background.js are read with `fs.readFileSync` seven times in this piece (24 times across the test pieces), and lines 617-618 read app/model.js and table-pillbox-view.js through sourceByName while lines 123 and 125 use the modelCode and tablePillboxViewCode constants for the same files. Add sidebar and service worker source constants beside modelCode in setup.js and use the constants throughout. [A]
- chrome-extension/app/bus.js:73-74: state:rangeError and state:rangeOk are state-change topics the controller publishes (content.js:151-156) for a range expression's parse result, which neither the application model nor a table on the page holds; that departs from the header's definition of the state-change family (lines 13-15) and from "One model for state". Decide whether the model holds the range status and publishes these, or the family definition widens to cover a controller result. [B]

From `docs/private/asx-20261220-chrome-extension-core-ladder.js.md`:

- ladder.js:141, readNumberCell's doc comment: "a suffix" uses the retired synonym; the vocabulary term is "a magnitude suffix" (vocabulary row magnitude suffix, Not column "suffix (a magnitude suffix)"). [A]
- ladder.js:197-198, classifyCell's doc comment: "the readers after it never read its characters" is false for the number reader: line 230 `extractNumbersInText(text)` reads the unblanked text, held dates and times included, and isMasked (line 233) drops each number that overlaps one. Reword to state that no stretch after it takes its characters. [A]
- ladder.js:199, classifyCell's doc comment: "the filters below hold a number" leaves out readNumberCell's whole-cell identifier check, which also holds a cell's number (line 153 `if (matchIdentifierShape(text.trim(), digitsSpanPieces)) return [];`). Name readNumberCell beside the filters. [A]
- ladder.js:18-19, header comment: "the core folder's number files" does not match the files the bare names come from: isInRanges sits in core/settings.js (the settings contract), and the date readers in core/dates.js. Write "the core folder's other shared library files, loaded ahead of this file". [A]
- ladder.js:208 and 212, classifyCell: `trimmedText` has one reader; inline as `isWholeCellQuoted(text.trim())`. [A]
- chrome-extension/tests/ladder-tests.js:209-212, classifyCell_unitNumbers: the two currency-switch-off checks ("CAD45.67" and "45.67 USD" under LADDER_OPTS_CURRENCY_OFF, both expecting no stretch) check one behavior of one function under one setup in two separate eq calls; join them in one case table, per the test rule under "Code style" in AGENTS.md. [A]
- ladder.js:225-231 with core/identifiers.js:270-320: each cell runs the identifier reader up to three times over the same text: getAddressRanges (address shape alone), getIdentifierMaskedRanges (every shape), and matchIdentifierShape in readNumberCell (every shape again, on the trimmed text). The shapes are independent, and digitsSpanPieces changes only identifiers that never count inside text, so one findIdentifiers call per cell could feed all three. The change alters the inputs and outputs of three exported identifier functions and runs on every cell of the data test and the rounding pass, so it needs a decision on whether the saving is worth the change. [B]

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose type, with no model or effort passed, so on the session's own LLM and effort.
- Mode: `full`. Run label: `asx`. Start time: 2026-12-20T17:39:31Z.
- Branch: `refactor/asx-20261220`, created from main at 9eb26fc2 (equal to origin/main) with no upstream. Not pushed (benchmark rule 1).
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`. No file skipped; no remaining files for a next run.

## Commits

- `842d3be9` refactor: tidy comments and names in chrome-extension/app/model.js
- `890f56d9` refactor: tidy comments and checks in chrome-extension/app/bus.js
- `562adcf8` refactor: tidy comments and a test in chrome-extension/core/ladder.js

## Progress by step

- Step 1: start time noted; branch created.
- model.js: find returned Group A 7, Group B 3. Action returned Group A 7, Group B 3, commit 842d3be9. Review round 1: APPROVE.
- bus.js: find returned Group A 12, Group B 1. Action returned Group A 13, Group B 1 (the findings file holds 12 `[A]` lines), commit 890f56d9. Review round 1: APPROVE.
- ladder.js: find returned Group A 6, Group B 1. Action returned Group A 6, Group B 1, commit 562adcf8; it left the header-comment finding (ladder.js:18-19) unmade as false. Review round 1: APPROVE.
- Check subagent: no defects; three Group A findings, all marked as lines that can stay.
- Step 4: cost report produced.
- Step 5: chat reply below.
- Step 6: findings files deleted after their lines were copied above.
- Step 7: skipped (benchmark rule 1: no push, no pull request).
- Step 8: cost report below.
- Step 9: not needed; the input held 3 files, under the batch of 10.

## Reviews

### model.js, commit 842d3be9: APPROVE

Every change is Group A; no defect in the branch's changes or on main. Findings, both Group A and marked as lines that can stay:

1. `chrome-extension/app/model.js:9`: "publishes its state-change topic" is singular, but `setActiveTable` publishes one of three active-table notices; "publishes a state-change topic" would be exact. Severity: minor wording.
2. `chrome-extension/app/model.js:19-20`: "holds when a caller passes publishes" reads oddly because `publishes`, the parameter name, is not marked as code. Severity: minor wording.

Suites the reviewer ran: extension 6307 passed, 0 failed; comment pointer check passed (58 pointers to 39 comments); vocabulary check passed.

### bus.js, commit 890f56d9: APPROVE

Every change is Group A; no findings. FYI, marked as lines that can stay: `background.js:176` still says "requester", and some test names still say "worker"; neither is a retired synonym or false.

Suites the reviewer ran: extension 6307 passed, 0 failed; `js/tests.js` 916 passed, 0 failed; `js/doc-tests.js` 92 passed, 0 failed; comment pointer check passed.

### ladder.js, commit 562adcf8: APPROVE

Every change is Group A; no findings. The reviewer listed each of the four changes as Group A with lines that can stay, confirming them.

Suites the reviewer ran: extension 6307 passed; `js/tests.js` 916 passed; `js/doc-tests.js` 92 passed; plugin 113 passed; `build-sheets --check` exit 0; comment pointer check passed.

### Check, whole branch

No text the branch made false and no defect. Findings, all Group A and marked as lines that can stay:

1. `chrome-extension/app/model.js:19-20`: "holds when a caller passes publishes" reads as a doubled verb; backticks around `publishes` would mark it as the parameter.
2. `chrome-extension/tests/source-checks-tests.js` (test names around line 573 and lines 849-856) and `chrome-extension/tests/pillbox-tests.js:1823` still say "worker" where `chrome-extension/tests/bus-tests.js` now says "the service worker".
3. `chrome-extension/background.js:175-176` says "the one requester" where `chrome-extension/app/bus.js` now says "the request's publisher".

Checks the check subagent ran: Sheets build check passed; comment pointer check passed; extension suite 6307 passed, 0 failed.

## Test suites run by the orchestrator agent (after the check)

- `node chrome-extension/tests.js`: 6307 passed, 0 failed.
- `node js/tests.js`: 916 passed, 0 failed.
- `node js/doc-tests.js`: 92 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed.
- `node scripts/build-sheets.js --check`: passed.

## Issue drafts

None. No review and not the check returned a defect on main, so the skill would file no `[follow-up]` issue.

## Chat reply (step 5)

**chrome-extension/app/model.js**

Decisions for you (Group B):
- The getter that returns the active table's lens metrics has no reader outside the tests. Choice: remove it and have the tests check the sidebar's redraw answer instead, or keep it as the tests' view into the model.
- The model's "make this table active" step has a quiet path that publishes no notice; only tests use it, since every real caller states what kind of change happened. Choice: require the kind of change and update about 40 test sites, or keep the quiet path for tests.
- Writing a setting for a table that never registered quietly creates a registry entry for it, so the model then reports that table as known even though it never passed the data test. Real callers only write to registered tables; tests rely on the quiet creation. Choice: refuse writes to unregistered tables and update the tests, or keep the quiet creation.

Group A 7, Group B 3.

Judgement calls:
- The new short comment about the lens metrics notice says the model publishes "when a caller passes" the publish flag, rather than "each caller passes", because the sidebar's redraw read passes no such flag.
- Old sprint plan files that describe the earlier behavior stay as written, because they are historical records.

Left unmade from the review, as lines the reviewer marked can stay: the header says a setter "publishes its state-change topic", where "a" would be more exact for the one setter with three possible notices; and the lens metrics comment reads oddly because the flag's name is not marked as code (the check returned the same point).

**chrome-extension/app/bus.js**

Decisions for you (Group B):
- Two event bus topics that report whether a range expression parsed are published by the controller, not the application model, which departs from the rule that state-change messages come from the model. Choice: move the range status into the model, or widen the definition of state-change messages to cover a controller result.

Group A 12, Group B 1.

Judgement calls:
- The event bus file's opening comment now says each part loads the bus before any file that "calls" it at load, not only "subscribes", because the content script and the service worker also register request answerers at load.
- "Requester" became "the request's publisher" in the bus comments, matching the vocabulary. One more "requester" in the service worker file was outside this file's findings and stays.
- The two lists of "nothing answers a request" test cases became one list; every case now checks the answer arrives exactly once, as the second list already did.
- The new shared test copies of the sidebar's and the service worker's source text replace every separate read of those files across all test files, not only in the bus tests.

Left unmade from the check, as lines the check marked can stay: two other test files still say "worker" where the bus tests now say "service worker"; and the service worker file still says "requester" where the bus now says "the request's publisher".

**chrome-extension/core/ladder.js**

Decisions for you (Group B):
- Each cell runs the identifier search up to three times over the same text. One search per cell could feed all three uses, but that changes the inputs and outputs of three shared functions on the path every cell takes during detection and rounding. Choice: whether the saving is worth that change.

Group A 6, Group B 1.

Judgement calls:
- The header comment's phrase "the core folder's number files" stays as written: the number library defines its number files as a load-order run that includes the settings and dates files, and the table step uses the same phrase, so that finding was false.
- The classification comment now says no later value takes a held value's characters, because the number reader does read those characters and then drops any number that overlaps them.

Totals: 3 files, Group A 25, Group B 5. All three reviews approved; the check found no defects. Five Group A wording findings from the reviews and the check were left unmade because the reviewer or the check marked them as lines that can stay.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 21 min · 19.2M tokens · 94% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.5M    98%     1%
find                first  3     8 min  7.1M    94%     5%
action              first  3     7 min  6.8M    96%     4%
review              first  3     2 min  1.8M    88%     12%
check               first  1     2 min  1.6M    93%     6%
orchestrator agent  fixes  1     1 min  391k    96%     3%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     20 min  18.8M   94%     5%
fixes  -     -     1 min   391k    96%     3%

Orchestrator agent, first pass, by file (setup before the first file: 4 turns, 309k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    258    5      78k               408k
chrome-extension/app/bus.js      336    4      86k               359k
chrome-extension/core/ladder.js  238    4      96k               395k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/app/model.js    258    7 A / 3 B   2.9M  1.5M    696k
chrome-extension/app/bus.js      336    12 A / 1 B  2.0M  4.3M    639k
chrome-extension/core/ladder.js  238    6 A / 1 B   2.1M  1.0M    514k
```

Findings: A 25, B 5
