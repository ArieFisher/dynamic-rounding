## Findings

### docs/private/asx-20261220-chrome-extension-app-model.js.md

- chrome-extension/app/model.js:8-9, header comment: "then publishes the whole new value through DR_BUS" is false. `setActiveTable` (line 70) and `setActiveLensMetrics` (line 47) publish `{}`, an empty payload. Reword to "then publishes its state-change topic through DR_BUS". [A]
- chrome-extension/app/model.js:19-23, lens metrics comment: the first two sentences repeat in full the reasons that content.js already holds beside the two callers: in the `request:activeTable` responder ("The answer already carries the lens metrics, so the responder stores them without publishing the lens metrics notice.") and in the re-apply pass ("A re-apply pass sends no settings notice, so the model publishes the lens metrics notice"). The last sentence, "The record is plain-value data, so the notice can cross to the extension's pages", is false: line 47 publishes `{}`, so the notice carries no record. Cut the paragraph to one line stating that the caller passes `publishes`, with its reason beside each call in content.js. [A]
- chrome-extension/app/model.js:66-67, comment "so a switch drops the previous table's": line 68 (`if (table !== activeTable) activeLensMetrics = null;`) drops the figures on every change of active table (an activation, a switch, and a discard), and "switch" in docs/vocabulary.md is a sidebar control. Reword to "so a change of active table drops the previous table's figures". [A]
- chrome-extension/app/model.js:125-126, fingerprint comment: "{ columnCount, headerTexts }" restates the shape that the `@returns` of `readTableFingerprint` in chrome-extension/lib/dr-table/detect.js already holds; cut the shape and keep the pointer to `readTableFingerprint`. [A]
- chrome-extension/tests/controller-tests.js:561-562, test group heading "and the simplified/original flag live in DR_MODEL": the vocabulary term is "on/off value", which the model reads from the table settings (model.js:215-216, `getTableSettings(table).enabled === true`). Reword to "and each table's on/off value live in DR_MODEL". [A]
- chrome-extension/tests/controller-tests.js:268, test name 'intent:activateTable: publishing the intent updates DR_MODEL.getActiveTable()' names the getter, a mechanism, under the test-name rule in AGENTS.md. Rename to 'intent:activateTable: publishing the intent makes its table active'. [A]
- chrome-extension/app/model.js:39, `getActiveLensMetrics` has no reader outside the tests: the redraw read answers its figures from `extractPreviewSamples` in content.js, not from the model, so the model's stored figures serve only the change test in `setActiveLensMetrics`, and the copy on write and on read (`copyLensMetrics`) guards a value no product path reads. Choice: keep the model as the holder and have the redraw read answer the figures from it (docs/design.md line 82 states the model holds them), or keep only what the change test needs and move the tests to the lens metrics notice. Recommendation: have the redraw read answer from the model, so the held figures have a reader and the design document stays true. [B]
- chrome-extension/app/model.js:137-138, `_ensureEntry` in every setter: a write to a table with no registry entry creates one. A late write after `teardownTableEntry` (for instance `setTableMaxMagnitude` in `resetTable` or in the first pass of `simplifyTableCells`, content.js:516 and 824) would leave an entry with no table pillbox and a null fingerprint, which `revalidateTableShape` reads as nothing to compare, and `hasTable` would read it as registered. Whether a real page path reaches this is unchecked (a guess from reading the callers). Choice: keep implicit creation, or have each setter write only to a registered table and drop the write otherwise (fail closed). The tests that write settings to unregistered fake tables would need a `registerTable` call. Recommendation: write only to a registered table. [B]

### docs/private/asx-20261220-chrome-extension-app-bus.js.md

- chrome-extension/tests/bus-tests.js:574, 579, 580, 591: test names call the service worker "the worker", a short label for the referent (Writing style, "Name the referent"); write "the service worker", as line 620 of the same file does. [A]
- chrome-extension/app/bus.js:76: "A table pillbox the view drew wrong" refers back with the short label "the view"; write "the table pillbox view". [A]
- chrome-extension/tests/bus-tests.js:607-608: the comment says "request() sends only to a tab, never to its own context", which is false: request() sends on the topic's route, `CARRIERS[TOPICS[topic].route](topic, payload, opts, callback);` (bus.js:286), and `request:submitsOn` and `request:submitCapture` take the extension-pages route (bus.js:59-60). Correct to "request() never delivers to its own context". [A]
- chrome-extension/tests/bus-tests.js:225-227: the reason publish() throws on a request topic (the answer would go nowhere, with nothing logged and nothing failed) sits in full in the test comment alone, with no comment beside the throw at bus.js:234-237; move the reason into a comment beside the throw in publish() and have the test comment point to it ("Keep the reason beside the code"). [A]
- chrome-extension/tests/bus-tests.js:66-71: the group heading "The depth guard itself." names a mechanism, not a behavior, and restates in full the reason the comment above `MAX_PUBLISH_DEPTH` (bus.js:143-147) holds ("recurse until the real call stack overflows"); rename the heading for the behavior (an unguarded publish cycle throws a catchable error) and point to the bus.js comment. [A]
- chrome-extension/app/bus.js:10-11: "The publisher only publishes it." adds nothing the next sentence does not hold; cut it. [A]
- chrome-extension/app/bus.js:21-22: "Same context only. publish() sends nothing to another context." states one fact twice; keep one sentence. [A]
- chrome-extension/app/bus.js:241, 283, 292: the check `typeof chrome === 'undefined' || !chrome.runtime` is written three times (publish, request, the listener's guard); one helper such as `hasChromeRuntime()` serves all three. [A]
- chrome-extension/app/bus.js:262-263, 281-282: respond() and request() each call assertKnownTopic then assertRequestFamily; folding the known-topic check into assertRequestFamily removes the repeated pair. [A]
- chrome-extension/app/bus.js:151: withDepthGuard's parameter `deliver` also runs a responder (bus.js:311-313), so the name is false for one of its two callers; rename it `run`. [A]
- chrome-extension/app/bus.js:155-158: the depth error ends "— likely an unguarded reentrant publish cycle" also when the cycle runs from one responder to another and never passes through publish() (bus.js:308-313, "while responding to"); the text is a failure path, so changing it to cover both cycles is a decision. [B]

### docs/private/asx-20261220-chrome-extension-core-ladder.js.md

- ladder.js:141 (readNumberCell doc comment): "a suffix" is the retired synonym of "magnitude suffix" (vocabulary row "magnitude suffix", Not column "suffix (a magnitude suffix)"); write "a magnitude suffix". [A]
- ladder.js:61-62 (readDatesAndTimesHoldingRanges doc comment): "overlaps a held range: a markup range or an address" coins "held range", a term docs/vocabulary.md does not define; write "overlaps a markup range or an address" and drop the coined term. [A]
- ladder.js:120 (maskedRanges doc comment): "holds every number that overlaps an entry" refers back with the bare label "an entry" (Writing style, "Name the referent"); write "overlaps one of these ranges". [A]
- ladder.js:18-19 (header comment): "The bare names the ladder calls come from the core folder's number files" is false: isInRanges (ladder.js:210) comes from core/settings.js:66, which is no number file. Write "from the core folder's files loaded ahead of this one" (scripts/build-sheets.js:40-47 holds the order). [A]
- ladder.js:121-122 (maskedRanges doc comment): "The identifier reader reads the text without its superscripts" leaves out the month-day read, which also takes the text without superscripts (ladder.js:132, `getMonthDayMaskedRanges(textWithoutSuperscripts, dateTimeSpans)`). Name both readers. [A]
- ladder.js:197-198 (classifyCell doc comment): "the readers after it never read its characters" is false for numbers: extractNumbersInText reads the whole text and isMasked drops each match over a held value afterward (ladder.js:229-233). Write that no later reader takes a stretch from its characters. [A]
- chrome-extension/tests/source-checks-tests.js:495-497 and 505-506: "content.js only calls classifyCell" and "content.js references them only transitively (via opts passed to classifyCell)" are false: content.js does not call classifyCell; classifyTableCell in chrome-extension/lib/dr-table/classify.js:96 does. Name classifyTableCell (lib/dr-table) as the caller. [A]
- ladder.js:208 and 212: the local `trimmedText` has one reader, `isWholeCellQuoted(trimmedText)`; pass `text.trim()` there and drop the local. [A]
- ladder.js:131 with ladder.js:214-216: the era-year masked ranges read `text`, with superscripts, while the comment at ladder.js:214-216 and the vocabulary's masked range row state that the date reader (whose row includes "the years an era marker binds") reads with each superscript blanked. Result on main, checked with classifyCell: "Founded 500<sup>*</sup> BC" (superscript at 11-12) rounds 500, while "Founded 500 BC" holds it as an era year. Passing `textWithoutSuperscripts` to getEraYearMaskedRanges makes a footnote marker on an era year hold the year as written, a visible change; the alternative keeps the code and states the exception in both comments. Recommend the code change, one rule for every date reader. [B]

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (claude-opus-5-5). Every subagent ran as Claude Code's general-purpose subagent type, with no model and no effort passed, so on the session's own LLM and effort.
- Mode: `full`. Run label: `asx`. Start time: 2026-12-20T00:29:26Z.
- Branch: `refactor/asx-20261220`, created from origin/main at 3ea677e6, with no upstream. Not pushed (benchmark rule 1).
- Batch: chrome-extension/app/model.js, chrome-extension/app/bus.js, chrome-extension/core/ladder.js. Nothing left over for a next run.

## Commits

- 14af56f9 refactor: correct comments and test names for chrome-extension/app/model.js
- b13971e8 refactor: tidy chrome-extension/app/bus.js
- b55946c1 refactor: correct comments for chrome-extension/core/ladder.js

## Reviews and the check

- Review of chrome-extension/app/model.js (14af56f9), round 1: **APPROVE**. One finding: Group A, nit, marked as one whose lines can stay. The header comment's new sentence "A publishing setter updates its field, then publishes its state-change topic" is slightly loose, because the active-table setter publishes only on a change and the lens metrics setter only when asked and the figures changed. Left unmade.
- Review of chrome-extension/app/bus.js (b13971e8), round 1: **APPROVE**. No findings; the reviewer confirmed each change as Group A.
- Review of chrome-extension/core/ladder.js (b55946c1), round 1: **APPROVE**. One finding: Group A, nit, marked as one whose lines can stay. The old header wording "the core folder's number files" was not false, since the number library's index defines the number files as a span that includes settings.js; and chrome-extension/core/table.js line 15 still says "number files", so the two headers now differ in wording. Both are true. Left unmade.
- Check of the whole branch: no false text, no contradiction between changed files. Two findings, both Group A and marked as ones whose lines can stay:
  1. The same ladder header wording as the ladder review's finding (repeated in the two generated library files): restoring "number files" would line the ladder up with the table step's header. Left unmade.
  2. The masked ranges comment in chrome-extension/core/ladder.js (around lines 120-121) says the identifier reader and the month-day read take the text without its superscripts; the cell classifier blanks only superscripts that are not ordinal suffixes. The comment points to the cell classifier for the exact rule, so it is loose, not false. Left unmade.
- No review or the check returned a defect in the branch's own changes, a defect on main, or a Group B finding. No fix round was needed.

## Test suites

Run by the orchestrator agent after the check, on the branch head b55946c1:

- `node chrome-extension/tests.js`: 6307 passed, 0 failed
- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed

Each review subagent ran the same suites on its commit with the same results; the bus review and the check also ran the vocabulary check, which passed.

## Issue drafts

None. No review or the check returned a defect on main, so the skill files no issue.

## Step 6

The three findings files were deleted after their lines were copied into the Findings section above. The commit-message drafts stay in the git-ignored scratch folder `docs/private/scratch/2026-12-20-refactor/`.

## Skipped under benchmark rule 1

- Step 7: push and pull request. The pull request body would have held the cost report below under `## Cost`.

## Chat reply (steps 5, 8, 9)

**chrome-extension/app/model.js** — Group A 6, Group B 2.

Decisions for you:
- The application model keeps the active table's lens metrics, but nothing in the product reads them back from the model: the sidebar's redraw answer computes its figures separately, so the stored copy only serves the check for "did the figures change". Either have the redraw answer read the figures from the model (so the stored copy has a reader and the design document stays true), or keep only what the change check needs. Recommendation: have the redraw answer read from the model.
- Every model setter quietly creates a registry entry when the table has none. A late write after a table is removed could leave a ghost entry that looks registered but has no table pillbox and no shape fingerprint. Whether a real page reaches this is unverified (a guess from reading the callers). Either keep the quiet creation, or have the setters write only to a registered table and drop the write otherwise. Recommendation: write only to a registered table.

Judgement calls the action step made:
- The model's comment on lens metrics now points to the comments beside each caller in the content script, rather than being cut to nothing, so a reader of the model still finds where the reason for publishing or not lives.
- The model's header comment now says a publishing setter publishes "its state-change topic", which holds for all four publishing setters whether the payload carries the new value or is empty.

Left unmade from the review: the header comment's sentence on what a setter publishes is slightly loose (two setters publish only under conditions). The reviewer marked it as fine to keep, and it is more accurate than the sentence it replaced.

**chrome-extension/app/bus.js** — Group A 10, Group B 1.

Decision for you:
- When an endless loop of messages trips the event bus's depth limit, the error text says "likely an unguarded reentrant publish cycle", even when the loop runs between request answerers and never passes through a publish. Changing the text covers both cases, but it changes an error message a person sees, so it needs your call. Recommendation (orchestrator agent's, not the find step's): reword it to cover both loops; the cost is one message string.

Judgement calls the action step made:
- The reason the event bus refuses to publish on a request topic now sits beside that refusal in the event bus code; the test keeps a one-line pointer to it rather than a second copy.
- The new helper that asks whether Chrome's messaging is present covers only the part the three checks share; the message-listener setup still checks for the listener on its own, because only that place needs it.
- The renamed test group heading describes the behavior (an endless publish loop ends in a catchable error) and points to the comment on the depth limit for the reason.
- Test names in other test files that also say "the worker" were left alone, because the finding covered the event bus tests only.

**chrome-extension/core/ladder.js** — Group A 8, Group B 1.

Decision for you:
- A year with an era marker, such as "500 BC", stays as written. But when a footnote marker sits between the year and "BC" ("500<sup>*</sup> BC"), the year rounds, because this one reader reads the text with its superscripts while every other date reader blanks them. Either make it read like the others (the year then stays as written, a visible change), or keep the code and write the exception into the comments. Recommendation: make it read like the others, one rule for every date reader.

Judgement calls the action step made:
- The table step's header comment makes the same "number files" claim the ladder's header comment made; it was outside this pass's input, so it was left for its own pass.
- In the test comment about the date and time switches, the cell classifier in the table package is named as the code that calls the ladder, since the content script reaches the ladder only through it.
- In the masked ranges comment, the second reader is called "the month-day read", since the vocabulary counts month-days as part of the date reader.

Left unmade from the review and the check:
- The ladder's header comment changed "the core folder's number files" to "the core folder's files loaded ahead of this file". The reviewer and the check both found the old wording was not false (the number library defines "number files" as a span that includes the settings file), and the table step's header still says "number files", so the two headers now differ in wording. Both are true, and both marked it fine to keep.
- The masked ranges comment says the two readers take the text without superscripts; the classifier keeps superscript ordinal suffixes such as "1st". The comment points to the classifier for the exact rule, so the check marked it loose but not false and fine to keep.

**Totals:** 3 files, Group A 24, Group B 4; 3 commits, all reviews approved, every suite passing.

**Cost report** (estimates):

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 17 min · 16.5M tokens · 94% cached · 6% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.3M    98%     1%
find                first  3     7 min  6.4M    94%     5%
action              first  3     3 min  3.7M    93%     6%
review              first  3     3 min  2.1M    89%     11%
check               first  1     2 min  2.4M    95%     4%
orchestrator agent  fixes  1     1 min  491k    97%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     16 min  16.0M   94%     6%
fixes  -     -     1 min   491k    97%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 230k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    259    4      78k               325k
chrome-extension/app/bus.js      337    4      86k               356k
chrome-extension/core/ladder.js  237    4      94k               387k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/app/model.js    259    6 A / 2 B   2.2M  931k    776k
chrome-extension/app/bus.js      337    10 A / 1 B  2.2M  1.3M    623k
chrome-extension/core/ladder.js  237    8 A / 1 B   2.1M  1.5M    685k
```

The batch held every file of the input, so no files remain for a next run.

Note: the find subagent for chrome-extension/core/ladder.js returned "Group A: 7", but its findings file holds 8 Group A lines; the counts above follow the file.

Findings: A 24, B 4
