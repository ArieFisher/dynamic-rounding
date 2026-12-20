# Refactor benchmark session

## Findings

From `docs/private/asx-20261220-chrome-extension-app-model.js.md`:

- chrome-extension/app/model.js:66-67: the comment "so a switch drops the previous table's" uses "switch" for a move to another element, while the code on line 68 drops the figures only when `table !== activeTable`, and the `switched` change (line 61, and the comment on line 57) also covers a fresh registration on the same element, which keeps the figures. Reword to "so a change to another table drops the previous table's figures." [A]
- chrome-extension/tests/controller-tests.js:336 and :328: the test name "static scan (hardened): ..." (line 336) carries "(hardened)", which records review history rather than input or result, and "... (sanity check on the scan itself)" (line 328, and the same suffix on line 309) names the mechanism. Drop both parentheticals; keep the rest of each name. [A]
- chrome-extension/app/model.js:8-9: the header's "A publishing setter updates its field, then publishes the whole new value through DR_BUS" is false for two of the four publishing setters: setActiveLensMetrics publishes `{}` (line 47) and setActiveTable publishes `{}` (line 70). Reword to "A publishing setter updates its field, then publishes its state-change topic through DR_BUS." [A]
- chrome-extension/app/model.js:22-23: "The record is plain-value data, so the notice can cross to the extension's pages" is false: the lens metrics notice carries `{}` (line 47), not the metrics record; the redraw read's answer carries the figures. Delete the sentence. [A]
- chrome-extension/app/model.js:19-22: the two reasons (a redraw read stores the figures without publishing because its answer already carries them; a re-apply pass publishes because no settings notice follows it) are also written in full at chrome-extension/content.js:190-191 and :958-961, and in the test comments at chrome-extension/tests/controller-tests.js:2488-2490 and :2574-2577. Keep the reasons once, in the model comment beside the change check, and cut each other copy to a pointer ("see setActiveLensMetrics in app/model.js"), as content.js already does for setTableSettings and setActiveTable. Keep the burst sentence at content.js:960-961, which holds a fact about the observer. [A]
- chrome-extension/app/model.js:169-172: getTableOriginalText reads the record, then tests it for undefined; `return getTableOriginal(table, cellEl)?.value;` returns the same value on every input (optional chaining is already in use in chrome-extension/lib/dr-table/detect.js). [A]
- chrome-extension/app/model.js:39-41: getActiveLensMetrics has no reader outside the tests (chrome-extension/tests/controller-tests.js:2509-2652). In production the stored figures serve only setActiveLensMetrics' change check (line 44), and copyLensMetrics (lines 26-33) exists for the getter's copy and the stored copy. Choice: remove the getter and store only what the change check needs, moving the tests to the lens metrics notice and the redraw read's answer; or keep it, since docs/design.md ("The application model is the one holder of application state") states that the model holds the active table's lens metrics. An exported function loses its output, so this needs a decision. [B]
- chrome-extension/app/model.js:70: the `if (change)` guard and the comment "With no change, the setter publishes nothing" (line 58) serve only tests: every production publisher of the activate intent passes a change (chrome-extension/content.js:71, :145, :368, :386), while chrome-extension/tests/setup.js:201 and controller-tests.js call setActiveTable without one to set the active table silently. Choice: require a change and give the tests their own way to set the active table, or keep the silent path. [B]
- chrome-extension/app/model.js:137-138, 156, 188, 202, 220, 229: every setter creates a registry entry through _ensureEntry, so a write to a table that never registered, or that a teardown just removed, adds a registry entry with no shape fingerprint and no table pillbox, and hasTable (detection's isRegistered) then reads true for it. No production path is known to do this today; the hazard is latent. Choice: create entries in registerTable alone and have each setter skip a missing entry (which also retires the "entry that a first write created" case in the fingerprint comment, lines 127-129, and may let chrome-extension/content.js:344's no-fingerprint branch go), or keep implicit creation. This changes which writes land, so it needs a decision. [B]

From `docs/private/asx-20261220-chrome-extension-app-bus.js.md`:

- Lines 117-121, comment on `senderTabId`: it states "The sidebar compares it with its bound tab's tab ID", but the service worker also reads `meta.tabId`: `background.js:177` and `:181` answer a submit only when it is null (a message from an extension page), and `background.js:190` captures the tab a placement fault came from. Correct the comment to name both readers. [A]
- Lines 76-78, comment on `state:placementFault`: "the view" does not name its referent (the table pillbox view), and "the table's index in the registry" uses a different word from the payload field `place` and the vocabulary's placement fault row ("the table's place in the registry"). Write "the table pillbox view" and "the table's place in the registry". [A]
- Lines 100-105, `decodeMessage`: `Object.assign({}, message)` followed by `delete payload[TOPIC_FIELD]` is one destructuring, `const { [TOPIC_FIELD]: topic, ...payload } = message;` (both copy own enumerable fields). [A]
- Lines 254-259, 261-263, 280-282: `respond()` and `request()` each call `assertKnownTopic(topic)` then `assertRequestFamily(topic, verb)`. Let `assertRequestFamily` call `assertKnownTopic` first, and drop the two separate calls; the thrown messages stay the same for every input. [A]
- Lines 308-313, the responder's depth guard in the onMessage listener, and its comment "A cycle from one responder to another never passes through publish(), so this guard alone limits it": `request()` always goes through a Chrome carrier, so a responder-to-responder cycle crosses contexts, and each context holds its own `publishDepth`. If Chrome delivers each message on a fresh call stack (to confirm in Chrome's messaging documentation before acting), the guard never reaches its cap in production; only the test `busDepthGuardCoversResponders` (chrome-extension/tests/bus-tests.js:486) trips it, by firing the listener synchronously from inside a responder. The error text also says "publish depth exceeded ... publish cycle" while responding. Choose: remove the responder's guard and its test, or keep it and correct the comment and the error text. Either changes a failure path. [B]
- Lines 197-200 and 223-227, `sendToTab`'s tab-in-front fallback: every caller of a tab-routed topic passes `opts.tabId` (the service worker from the click or the fault, the sidebar from its bound tab). The sidebar's tab ID is null only when its own identical front-tab query (sidebar.js:44) found no tab, so the bus repeats a query that already came back empty. Removing the fallback makes a tab-routed send with no tab ID answer undefined (or throw on a publish), drops a duplicate of the sidebar's lookup, and changes the test `busRouteDeterminesCarrier` (bus-tests.js:163). [B]

From `docs/private/asx-20261220-chrome-extension-core-ladder.js.md`:

- chrome-extension/core/ladder.js:141 (readNumberCell comment): "a suffix" uses the retired synonym for magnitude suffix (vocabulary row "magnitude suffix", Not: "suffix (a magnitude suffix)"); write "a magnitude suffix". [A]
- chrome-extension/core/ladder.js:24 and :208-212: the function isWholeCellQuoted names the concept the vocabulary calls a "quoted cell"; rename it to isQuotedCell (one caller, at line 212, no test or other file names it) and let it trim its own text, which drops the trimmedText local that line 212 alone reads. [A]
- chrome-extension/core/ladder.js:61-62, :73-75, :100-101, :197-199: "held" and "held range" (a markup range or an address, whose dates and times stay as written; the isHeld field) have no vocabulary row, beside the defined "masked range" and the retired "held cell"; and "holds" carries two senses in one sentence at line 199 ("dateTimeStretches holds the rules that hold a date or a time"), the state verb and "keeps as written", the second shared with docs/design.md line 54. Decide whether "held" gets a vocabulary row or the code and the design document move to "stays as written" (renaming isHeld and heldRanges). [B]
- chrome-extension/core/ladder.js:196-198 (classifyCell doc): "A value held stays as written and takes no stretch, and the readers after it never read its characters" is false for numbers: line 230 `? extractNumbersInText(text)` reads the full text, held values included, and line 233 `.filter((m) => !isMasked(masked, m))` drops each number that overlaps one. Reword: the date and time readers after it never read its characters, and every number that overlaps it stays as written. [A]
- chrome-extension/core/ladder.js:17-18 (header): "whether the cell's digits sit in more than one text piece (from the piece layout)" holds for the page caller alone; the plugin derives digitsSpanPieces from the markdown adapter's `<br>` split (claude-code-plugin/hooks/markdown-adapter.js:207). Write "(the piece layout on a page, the markdown adapter in the plugin)", as the markup-ranges clause above it does. [A]
- chrome-extension/core/ladder.js:18-19 (header): "The bare names the ladder calls come from the core folder's number files" is too narrow: isInRanges comes from core/settings.js, findDates and the month-day and era-year readers from core/dates.js, and the identifier reader from core/identifiers.js (scripts/build-sheets.js lists the order). Write "from the core folder's files loaded ahead of this file". [A]
- chrome-extension/core/ladder.js:120 (maskedRanges doc): "classifyCell holds every number that overlaps an entry" refers back with "an entry", a word the vocabulary retires in another sense (classified cell), and uses "holds" for "keeps as written"; write "classifyCell keeps every number that overlaps one of them as written". [A]
- chrome-extension/tests/source-checks-tests.js:495-497 and :505-507 (comments in the test that the date and time switches reach core/ladder.js): "content.js only calls classifyCell" and "via opts passed to classifyCell" are false: content.js calls classifyTableCell (chrome-extension/content.js:820 `classifyTableCell(cellObj, rowIndex, opts, rangeParse.ranges)`), and classifyTableCell in lib/dr-table/classify.js:96 calls classifyCell. Write classifyTableCell, which passes the options on to classifyCell. [A]

## Steps not followed

- The skill tells the orchestrator agent to send no chat output until every step has finished. The harness asked several times for a short status line mid-run, and I sent one short line each time.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`), at the session's effort. Every subagent: Claude Code `general-purpose` type, no model or effort passed (session LLM and effort).
- Mode: `full`, run label `asx`.
- Start time: 2026-12-20T17:39:07Z
- Branch: `refactor/asx-20261220`, from main at 9eb26fc2, no upstream. Not pushed (benchmark rule 1).
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`. No files left for a next run.

## Commits

- e998f21a refactor: tidy comments and one getter in chrome-extension/app/model.js
- b0eda809 refactor: drop a mechanism note from a source-check test name
- def0c275 refactor: tidy comments and two checks in chrome-extension/app/bus.js
- e817cd7f refactor: tidy comments and the quoted-cell check in chrome-extension/core/ladder.js

## Progress by file

### chrome-extension/app/model.js

- Find: Group A 6, Group B 3.
- Action: 6 Group A cleanups made, commit e998f21a.
- Review round 1: APPROVE. Findings: (1) Group A nit, model.js:64-65, the comment "a change to another table" leaves out the change to no table (after a discard); reviewer marked the lines as ones that can stay, so left unmade. (2) Group A, chrome-extension/tests/source-checks-tests.js:1500, a test name still held "(sanity check on the scan itself)"; made in follow-up commit b0eda809. Suites: extension 6307 pass, js 916 pass, doc-tests 92 pass, plugin 113 pass, Sheets build check clean, comment pointers 58 pointers to 39 comments pass.
- Follow-up commit b0eda809: Sheets build ran (no change), extension suite 6307 pass, 0 fail.
- Review round 2: APPROVE, no findings. Extension suite 6307 pass.

### chrome-extension/app/bus.js

- Find: Group A 4, Group B 2.
- Action: 4 Group A cleanups made, commit def0c275. No judgement calls.
- Review round 1: APPROVE, no findings. Suites: extension 6307 pass, js 916 pass, doc-tests 92 pass, plugin 113 pass, Sheets build check exit 0, comment pointers pass.

### chrome-extension/core/ladder.js

- Find: Group A 7, Group B 1.
- Action: 6 Group A cleanups made, 1 reverted, commit e817cd7f (generated Sheets and plugin libraries rebuilt in the same commit).
- Review round 1: APPROVE, no findings. Suites: Sheets build check exit 0, extension 6307 pass, js 916 pass, doc-tests 92 pass, plugin 113 pass, comment pointers pass.

### Check (whole branch)

- No findings.

## Issue drafts

None. No review or the check returned a defect on main.

## Final reply

### chrome-extension/app/model.js (the application model)

Decisions for you:
- The model has a function that returns the active table's lens metrics, but only the tests read it; the product itself never does. Choice: remove it and keep only what the model needs to tell whether the figures changed, moving its tests to the notice and the sidebar's redraw read; or keep it, because the design document says the model holds the active table's lens metrics. Removing it takes an output away from an exported function, so it needs your call.
- The function that sets the active table has a silent path: called with no kind of change, it publishes nothing. Every real caller passes a kind of change; only the tests use the silent path to set the active table quietly. Choice: require a kind of change and give the tests their own way, or keep the silent path.
- Every write to a table's settings or originals creates a registry entry if none exists. A write to a table that never registered, or one just torn down, would leave an entry with no shape fingerprint and no table pillbox, which detection would then treat as registered. No real path does this today. Choice: create entries only at registration and skip writes to a missing entry, or keep the implicit creation.

Counts: Group A 6, Group B 3; 6 Group A cleanups made by the action step, plus 1 from the review (below).

Judgement calls:
- The comment holding the reasons for when the model publishes the lens metrics notice moved to sit directly above that setter, so the new pointers from the content script and the tests land on it.
- In the content script's re-apply pass comment, the clause saying the sidebar sends a redraw read on the notice was also dropped, because the vocabulary row for the lens metrics notice already states it.
- A fourth test name, in the source-check tests, carried the same mechanism note; the action step left it because its finding did not list it. The review then returned it, and the run made it.

From the review: one Group A finding left unmade. A comment says "a change to another table" drops the previous table's figures; it also happens on a change to no table. The reviewer marked the lines as ones that can stay, since the comment is true but incomplete.

### chrome-extension/app/bus.js (the event bus)

Decisions for you:
- The bus has a depth guard on its responders, with a comment saying it alone stops a cycle between responders. A request always crosses to another context through Chrome's messaging, and each context counts its own depth, so if Chrome delivers each message on a fresh call stack (not yet checked against Chrome's documentation), the guard never trips in real use; only a test trips it. Its error text also says "publish" while responding. Choice: remove the guard and its test, or keep it and correct the comment and error text. Either changes a failure path.
- When a tab-routed message has no tab ID, the bus falls back to the tab in front. Every real caller passes a tab ID; the sidebar's is empty only when its own identical lookup found no tab, so the bus repeats a lookup that already came back empty. Removing the fallback changes what a send with no tab ID does and changes one test.

Counts: Group A 4, Group B 2; 4 Group A cleanups made.

Judgement calls: none.

### chrome-extension/core/ladder.js (the classification ladder)

Decision for you:
- The ladder's code and the design document use "held" and "held range" for a markup range or an address whose dates and times stay as written, but the vocabulary has no row for it, sits beside the defined "masked range", and retires "held cell". One sentence also uses "holds" in two senses. Choice: give "held" a vocabulary row, or move the code and the design document to "stays as written", renaming the two names that carry "held".

Counts: Group A 7, Group B 1; 6 Group A cleanups made.

Judgement calls and reverted cleanups:
- Reverted: rewording the header's "the core folder's number files". The number library's own comment defines the number files to include the files the finding named, so the sentence was already true, and the table step's header uses the same phrase.
- The fix to the comment on how a cell is classified kept the word "held", since the open decision above covers that word.

### Totals

3 files. Find step: Group A 17, Group B 6. Reviews and the check: 2 more Group A findings (1 made, 1 left unmade), no Group B, no defects. Cleanups made: 17.

### Remaining files

None.

### Cost report

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 19 min · 18.6M tokens · 95% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   1.6M    99%     1%
find                first  3     8 min   7.8M    95%     4%
action              first  3     6 min   5.4M    95%     4%
review              first  3     2 min   1.7M    87%     12%
check               first  1     1 min   954k    91%     8%
orchestrator agent  fixes  1     1 min   891k    98%     1%
review              fixes  1     <1 min  252k    99%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     17 min  17.4M   94%     5%
fixes  -     -     2 min   1.1M    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 231k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    260    7      78k               568k
chrome-extension/app/bus.js      333    4      89k               364k
chrome-extension/core/ladder.js  241    4      95k               391k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/app/model.js    260    6 A / 3 B  3.4M  2.1M    765k
chrome-extension/app/bus.js      333    4 A / 2 B  1.4M  1.2M    493k
chrome-extension/core/ladder.js  241    7 A / 1 B  3.0M  2.1M    452k
```

Findings: A 19, B 6
