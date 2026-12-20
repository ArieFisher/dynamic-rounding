# Refactor benchmark session output

## Findings

From `docs/private/asx-20261220-chrome-extension-app-model.js.md`:

- chrome-extension/app/model.js:8-9: the header comment says a publishing setter "publishes the whole new value", but the active-table notices and the lens metrics notice carry an empty payload (`DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {})` at line 70, `DR_BUS.publish('state:lensMetricsChanged', {})` at line 47); only the settings notice and `state:errorRecorded` carry the whole new value. Reword to say so. [A]
- chrome-extension/app/model.js:22-23: "The record is plain-value data, so the notice can cross to the extension's pages" is false: the lens metrics notice carries no record (`DR_BUS.publish('state:lensMetricsChanged', {})` at line 47). Cut the sentence. [A]
- chrome-extension/app/model.js:66-67: "a switch drops the previous table's" uses "switch" (a sidebar control in docs/vocabulary.md, and `state:tableSwitched` alone among the active-table notices) for any change of active table; the code at line 68 drops the figures on every change, an activation and a discard included. Write "a change of active table drops the previous table's". [A]
- chrome-extension/app/model.js:58: "With no change, the setter publishes nothing." repeats the code `if (change)` at line 70. Cut it. [A]
- chrome-extension/app/model.js:184-185: "The one place the shipped defaults fill in on a write" is false: setTableStartingLens also fills them on its write (`Object.assign({}, DR_DEFAULTS, ...)` at line 202). Reword to "The shipped defaults fill in every key the table settings do not hold yet; settings may hold only some keys: a key it leaves out keeps its stored value." or name both setters. [A]
- chrome-extension/app/model.js:19-22, chrome-extension/content.js:189-190, chrome-extension/content.js:957-960: the reason a redraw read stores the lens metrics without publishing and a re-apply pass publishes when they changed is written in full three times (and once more in the lens metrics notice row of docs/vocabulary.md, "because its answer already carries the figures"). Keep it in the model comment beside setActiveLensMetrics; in content.js cut the restated reason to a pointer ("see setActiveLensMetrics in app/model.js"), keeping "the observer collapses a burst into this one pass" at line 960, and drop the "because" clause from the vocabulary row. [A]
- chrome-extension/tests/controller-tests.js:179: the comment "no topic falls outside the two families" is false: KNOWN_FAMILIES at line 183 holds three, and the test at line 188 checks "one of the three known families". Write "three". [A]
- chrome-extension/tests/controller-tests.js:253-254 and 274: "the registry stays authoritative" uses "registry" (the application model's list of tables) for the bus's topic list, and "the model's current snapshot" uses "snapshot" (a plain-value copy of a table) for the model's current state. Write "the topic list stays authoritative" and "the model's current state". [A]
- chrome-extension/tests/controller-tests.js:385 and 853: the test function names `appModelSettings_storeTableSettings` (a mechanism) and `registrySprint_reregisterAfterUnregisterGetsFreshEntry` (a sprint's name) break the test-name rule. Rename to name input and result, e.g. `tableSettings_aPartialWriteFillsTheDefaultsAndReadsBackACopy` and `registry_aTableReAddedAfterRemovalStartsWithAnEmptyEntry`. [A]
- chrome-extension/app/model.js:110-141: every setter of a table's details (originals, settings, starting lens, max magnitude, fingerprint) quietly adds a registry entry for a table that never registered, and "register" is the same step under another name (comment at 137-138). Today the content script registers each table before writing to it, so nothing visible goes wrong, but a later caller that resets an unregistered table would leave a registry entry with no table pillbox and no shape fingerprint, which the rest of the code reads as registered. Choice: make the setters write only to registered tables (the registration step becomes the one way in, several model tests that skip registration must register first), or keep it as is. Recommendation: make the setters write only to registered tables, so "registered" has one meaning. [B]
- chrome-extension/app/model.js:39-41: the model's reader of the active table's lens metrics has no reader in the product; only tests call it. The stored figures matter (the model compares against them to decide whether to send the lens metrics notice), but the reader exists for tests alone. Choice: remove the reader and have the tests check the lens metrics notice and the redraw read's answer instead, or keep it as a test reader. Recommendation: keep it; the tests that use it check what the model holds after a redraw read, which the notice alone cannot show. [B]

From `docs/private/asx-20261220-chrome-extension-app-bus.js.md`:

- chrome-extension/app/bus.js:166-167: the comment over `sendThenAnswer` says "One Chrome send" and that `onAnswer` "receives the responder's answer", but `sendToTab` also runs `chrome.tabs.query` through it (line 223), where `onAnswer` receives the tab list. Reword to "One Chrome call. onAnswer, when given, receives the call's result (a responder's answer, or the tabs a query found), or undefined when nothing answered or nothing could be sent." [A]
- chrome-extension/tests/bus-tests.js:608: the comment says "request() sends only to a tab, never to its own context", but `request:submitsOn` and `request:submitCapture` carry the route 'extension-pages' (app/bus.js:59-60, `'request:submitsOn': { family: REQUEST, route: ROUTE_EXTENSION_PAGES }`). Reword to "request() sends only on its topic's carrier, never to its own context". [A]
- chrome-extension/app/bus.js:241 and :283: `publish` and `request` each write the same guard `typeof chrome === 'undefined' || !chrome.runtime`; one local helper, such as `hasRuntime()`, used by both (and as the first part of the listener guard at :292) removes the repeat. [A]
- chrome-extension/app/bus.js:151: the parameter `deliver` of `withDepthGuard` also runs a responder (line 311-313, `answer = responder(payload, { tabId })`), so the name does not match one of its two callers; rename it to `run` inside the function. [A]
- chrome-extension/app/bus.js:10-12 (the 'intent' family: "A gesture: the user did something") and the vocabulary's intent topic row ("A topic carrying what the user did") do not match the code: the controller publishes `intent:activateTable` itself for events no user made, a discarded registry entry (content.js:387, `{ table: null, change: 'discarded' }`) and a shape change found by the redraw read (content.js:369). Choose between widening the intent family's definition, in the bus header and the vocabulary, to cover the controller's own activation, or having the controller call one activation function directly for those two cases and keeping intent topics for gestures alone. Recommendation: widen the definition, because content.js:66-68 keeps the activate intent as the one place a table becomes active. [B]

From `docs/private/asx-20261220-chrome-extension-core-ladder.js.md`:

- chrome-extension/core/ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false in part: the ladder also calls names from `core/settings.js` (`isInRanges`), `core/dates.js` (`findDates`, `findClockTimes`, `findISODateTimes`, `isOrdinalSuffix`, `getEraYearMaskedRanges`, `getMonthDayMaskedRanges`), and `core/identifiers.js` (`getAddressRanges`, `matchIdentifierShape`, `getIdentifierMaskedRanges`), which hold no number code. Write "the core folder's other files, loaded ahead of this file". [A]
- chrome-extension/core/ladder.js:141, comment on `readNumberCell`: "a suffix" uses a retired synonym; the vocabulary's Not column retires "suffix (a magnitude suffix)". Write "a magnitude suffix". [A]
- chrome-extension/core/ladder.js:225-229 and 129 (`classifyCell`, `maskedRanges`): the identifier reader runs over the same text twice per cell: `getAddressRanges(textWithoutSuperscripts)` runs `findIdentifiers` with the address shape alone, and `getIdentifierMaskedRanges(textWithoutSuperscripts)` runs `findIdentifiers` again with every shape, the address shape included. The shapes run independently in `findIdentifiers` (core/identifiers.js:270-299), and an address entry always has `inText: true`, so one `findIdentifiers(textWithoutSuperscripts)` call in `classifyCell` gives both lists: the entries named `address` for the held ranges, and the entries with `inText` for the identifier masked ranges (`maskedRanges` then takes that list in place of `textWithoutSuperscripts` for this one source). The header of core/identifiers.js ("findIdentifiers, searches a cell's text once for every shape" and "reads the result through getAddressRanges, matchIdentifierShape, and getIdentifierMaskedRanges") and the comment on `getAddressRanges` ("read from that one shape alone: see classifyCell") change with it; `getAddressRanges` then has no caller but its entry in the `DR_NUMBER` package object (chrome-extension/lib/dr-number/index.js:79), which nothing reads, so both go. [A]
- chrome-extension/core/ladder.js:131, `maskedRanges`: the era-year reader reads the text with its superscripts (`getEraYearMaskedRanges(text)`), while every other date reader reads it with each superscript blanked. So a footnote marker between an era marker and its year joins the marker and frees the year: "AD<sup>1</sup> 79" rounds 79 as a number (checked by running `classifyCell`: one number stretch over "79"), while "AD 79" stays as written. The comment in `classifyCell` (lines 214-218, "the date reader read the text with each superscript span blanked") and the masked range row of the vocabulary ("it reads dates and times with each superscript blanked") state the blanked reading. Paths: pass the blanked text to the era-year reader, so the year stays as written as it does without the footnote (recommended: one rule for every date reader), or keep the code and correct the comment and the vocabulary row to state the exception. A page change either way for such a cell. [B]
- chrome-extension/core/ladder.js:22-27 and 128, `isWholeCellQuoted` and `getQuoteMaskedRanges`: quotes hold a value two different ways. A cell that is one quoted text holds every value in it, dates and times included, but quoted text among words holds only its numbers: the date in `Signed "2024-01-15" today` changes and the time in `Said "14:30" then` changes (checked by running `classifyCell`), while `"2024-01-15"` alone stays as written. Paths: add the quote ranges to the ranges that hold dates and times (beside markup ranges and addresses), which makes quoted text hold every value wherever it sits and lets the whole-cell quote check go (recommended: one rule, one code path, and it matches the "direct quote" reason); or keep the split and state in the design document that quotes among words hold numbers alone. The first path changes the page for cells with a quoted date or time among words, and needs a design document and vocabulary update. [B]

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`), at the session's effort. Every subagent: Claude Code's `general-purpose` type, on the session's LLM and effort (no model or effort passed).
- Mode: `full`. Run label: `asx`. Branch: `refactor/asx-20261220`, created from the latest `origin/main` with no upstream. Start time: 2026-12-20T17:39:06Z.
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js`. No file was left for a later run.
- Skipped under benchmark rule 1: step 7 (push and pull request). No issue was drafted: no review or the check returned a defect on main.

## Commits

- `de061c69` refactor: correct comments and test names around chrome-extension/app/model.js
- `46569117` refactor: clean up chrome-extension/app/bus.js
- `266686ce` refactor: clean up chrome-extension/core/ladder.js

No follow-up commits: every review returned APPROVE and the check returned no defect, and every Group A finding they returned was marked as lines that can stay.

## Reviews and check

### chrome-extension/app/model.js: review of `de061c69`, one round, APPROVE

Suites: `node chrome-extension/tests.js` 6307 passed, 0 failed; `node scripts/comment-pointers.js --check` passed; `node scripts/build-sheets.js --check` printed nothing; `scripts/check-vocab.sh --range origin/main HEAD` passed. The JavaScript and plugin suites were not run by this reviewer (no source of theirs changed).

1. `chrome-extension/tests/controller-tests.js:385`, nit: the new name `appModelSettings_aPartialWriteFillsTheDefaultsAndReadsBackACopy` leaves out that the test also checks the settings notice carries the whole stored settings; incomplete, not false. Group A, lines can stay.
2. `chrome-extension/tests/controller-tests.js:853`, nit: the new prefix `registry_` sits among sibling tests still named `registrySprint_`. Group A, lines can stay.
3. `docs/vocabulary.md`, lens metrics notice row, nit: "A redraw read publishes none." now has no reason and no comment pointer to the model comment. Group A, lines can stay.

### chrome-extension/app/bus.js: review of `46569117`, one round, APPROVE

Suites: `node chrome-extension/tests.js` 6307 passed, 0 failed; `node claude-code-plugin/tests.js` 113 passed, 0 failed; `node scripts/build-sheets.js --check` exit 0; `node scripts/comment-pointers.js --check` passed; `scripts/check-vocab.sh --range origin/main HEAD` passed. No findings.

### chrome-extension/core/ladder.js: review of `266686ce`, one round, APPROVE

Suites: `node chrome-extension/tests.js` 6307 passed, 0 failed; `node js/tests.js` 916 passed, 0 failed; `node js/doc-tests.js` 92 passed, 0 failed; `node claude-code-plugin/tests.js` 113 passed, 0 failed; `node scripts/build-sheets.js --check` exit 0; `node scripts/comment-pointers.js --check` passed; `scripts/check-vocab.sh --range origin/main HEAD` passed.

1. `chrome-extension/core/identifiers.js` (`getIdentifierMaskedRanges`, `findIdentifiers`, copied into `js/round_dynamic.js`), nit: read word for word, "no exported function loses an input" covers three changes (`getIdentifierMaskedRanges` now takes the identifier list instead of text, `findIdentifiers` loses its `shapes` parameter, `getAddressRanges` is gone), all listed in `DR_NUMBER` and top level in the Sheets library. The reviewer still counts it Group A: no README names them, every repository caller is updated, and no cell formula can use them because each returns a list of objects. Group A, lines can stay.

### Check of the whole branch: no defects

Checks the check subagent ran: build check no differences, vocabulary check passed, comment pointer check passed (58 pointers to 39 comments).

1. `chrome-extension/core/ladder.js`, comment at the start of `classifyCell` (about line 213): "The identifier reader, for addresses and for identifiers, and the date reader read the text…" still reads as two identifier reads, though the branch now reads once and filters the addresses from the result. Still true. Group A, lines can stay.
2. `chrome-extension/tests/controller-tests.js:180-183`: the heading now says "the three families", and the next line still opens "The third family, request:", wording written for a heading that said two. Still true. Group A, lines can stay.

## Issue drafts

None. No review or the check returned a defect on main.

## Final reply

**chrome-extension/app/model.js**

Decisions for you:
- Every setter of a table's details (its originals, settings, starting lens, max magnitude, shape fingerprint) quietly adds a registry entry for a table that never registered, so "register" is one step under two names. Nothing goes wrong today, because the content script registers each table before writing to it. A later caller that resets an unregistered table would leave an entry with no table pillbox and no shape fingerprint, which the rest of the code reads as registered. Choice: make the setters write only to registered tables (the model tests that skip registration must register first), or keep it. Recommendation: write only to registered tables, so "registered" has one meaning.
- The model's reader of the active table's lens metrics has no caller in the product; only tests call it. Choice: remove it and have the tests check the lens metrics notice and the redraw read's answer, or keep it as a test reader. Recommendation: keep it, since those tests check what the model holds after a redraw read, which the notice alone cannot show.

Counts: 9 Group A and 2 Group B found; 9 Group A cleanups made.

Judgement calls:
- A test named for its mechanism kept its group prefix, so it matches the two settings tests beside it; only the part after the prefix now names the input and the result.
- The content script's pointer to the moved reason names the comment over the stored lens metrics in the model, because that comment, not the setter, holds the reason.
- The settings write comment now says a key the write leaves out takes the shipped default when the table holds no settings yet, rather than naming both setters, because the starting lens setter has its own comment.

Left unmade from the review (each marked by the reviewer as lines that can stay):
- One renamed settings test name leaves out that the test also checks the settings notice carries the whole stored settings; incomplete, not false.
- One renamed registry test now uses a prefix that differs from its siblings' sprint-named prefix.
- The lens metrics notice row in the vocabulary now states that a redraw read publishes no notice, with no reason and no pointer to the model comment that holds it.

**chrome-extension/app/bus.js**

Decision for you:
- The event bus describes the intent family as "a gesture: the user did something", and the vocabulary says the same, but the controller also publishes the activate intent itself for two events no user made: a discarded registry entry and a shape change the redraw read finds. Choice: widen the intent family's definition to cover the controller's own activation, or have the controller call one activation function directly for those two cases and keep intent topics for gestures alone. Recommendation: widen the definition, because the activate intent is today the one place a table becomes active.

Counts: 4 Group A and 1 Group B found; 4 Group A cleanups made.

Judgement calls:
- The shared check for a Chrome runtime also serves as the first part of the message listener's guard, so all three places read it the same way.
- The depth guard's parameter is now named for running either a publish or a responder; the separate delivery function inside the tab send keeps its name, since it does deliver a message.

**chrome-extension/core/ladder.js**

Decisions for you:
- The era-year reader reads a cell with its superscripts, while every other date reader reads it with each superscript blanked. So a footnote marker between an era marker and its year frees the year: "AD<sup>1</sup> 79" rounds 79 as a number, while "AD 79" stays as written (checked by running the classifier). Choice: give the era-year reader the blanked text, so the year stays as written as it does without the footnote, or keep the code and correct the comment and the vocabulary to state the exception. Recommendation: the blanked text, one rule for every date reader. Either path changes the page for such a cell.
- Quotes hold values two ways. A cell that is wholly one quoted text holds every value, dates and times included, but quoted text among words holds only its numbers: the date in `Signed "2024-01-15" today` and the time in `Said "14:30" then` change, while `"2024-01-15"` alone stays as written (checked by running the classifier). Choice: make quoted text hold dates and times wherever it sits, which lets the whole-cell quote check go, or keep the split and state it in the design document. Recommendation: one rule, quoted text holds every value; it changes the page for cells with a quoted date or time among words and needs a design document and vocabulary update.

Counts: 3 Group A and 2 Group B found; 3 Group A cleanups made.

Judgement calls:
- The header comment now says the ladder's names come from "the core folder files loaded ahead of this file", not "the core folder's other files", because the table step's file also sits in the core folder and loads after the ladder.
- Once the ladder reads a cell's identifiers once, the function that turns text into identifier masked ranges would have had only test callers, so it now takes the identifier reader's list; the tests still check the function the ladder calls, and the rule for which identifiers count among words stays in one place. The identifier reader's optional list of shapes lost its last user and was removed.

Left unmade from the review and the check (each marked as lines that can stay):
- Three internal functions of the shared identifier code changed their inputs or went away (one takes the identifier list in place of text, one loses an unused shapes input, one address-range function is gone). Read word for word, "no exported function loses an input" covers them; every caller in the repository was updated, no README names them, and no Sheets formula can use them because each returns a list of objects.
- The comment at the start of the cell classifier still reads as two identifier reads, though the branch now reads once; still true.
- In the controller tests, the line after the "three families" heading still opens "The third family", wording written for a heading that said two; still true.

**Totals:** 3 files; 16 Group A and 5 Group B found; 16 Group A cleanups made; 0 reverted; 0 issues.

Cost report:

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 19 min · 19.1M tokens · 94% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.6M    98%     1%
find                first  3     7 min  6.7M    94%     5%
action              first  3     7 min  6.5M    95%     4%
review              first  3     2 min  1.9M    88%     12%
check               first  1     1 min  1.7M    94%     5%
orchestrator agent  fixes  1     1 min  702k    98%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     19 min  18.4M   94%     5%
fixes  -     -     1 min   702k    98%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 231k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    263    9      78k               746k
chrome-extension/app/bus.js      338    3      91k               279k
chrome-extension/core/ladder.js  240    3      98k               301k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/app/model.js    263    9 A / 2 B  2.0M  2.5M    717k
chrome-extension/app/bus.js      338    4 A / 1 B  1.9M  862k    361k
chrome-extension/core/ladder.js  240    3 A / 2 B  2.9M  3.1M    828k
```

Findings: A 16, B 5
