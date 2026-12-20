# Refactor benchmark session

## Findings

### chrome-extension/app/model.js (findings file)

- chrome-extension/app/model.js:8-9 (header comment): "A publishing setter updates its field, then publishes the whole new value through DR_BUS" is false for two of the three publishing setters: setActiveTable publishes `DR_BUS.publish(ACTIVE_TABLE_NOTICES[change], {})` (line 70) and setActiveLensMetrics publishes `DR_BUS.publish('state:lensMetricsChanged', {})` (line 47), both with an empty payload; only recordError and setTableSettings carry the new value. Reword to "then publishes a state-change topic through DR_BUS". [A]
- chrome-extension/app/model.js:22-23 (lens metrics comment): "The record is plain-value data, so the notice can cross to the extension's pages" no longer holds: the lens metrics notice carries no record (line 47 publishes `{}`; docs/vocabulary.md "lens metrics notice": "Its payload is empty"). Delete the sentence. [A]
- chrome-extension/app/model.js:19-22, chrome-extension/content.js:189-190, chrome-extension/content.js:959-962: the same reason (a redraw read stores the figures without publishing because its answer carries them; a re-apply pass publishes because no settings notice follows it) is written in full in three comments, besides the "lens metrics notice" row of docs/vocabulary.md. Keep it once beside setActiveLensMetrics in model.js and cut the two content.js restatements to what they add (the burst collapse at 961-962), with a pointer to the comment above setActiveLensMetrics in app/model.js. [A]
- chrome-extension/app/model.js:58: "With no change, the setter publishes nothing." repeats `if (change)` on line 70. Delete it. [A]
- chrome-extension/app/model.js:66-67: "a switch drops the previous table's" uses "switch", which docs/vocabulary.md defines as a sidebar on/off control, and it does not match the code: line 68 drops the figures on any change of element (`if (table !== activeTable)`), a right-click activation or a discard included, and keeps them on a 'switched' notice to the same element. Write "a change of active table drops the previous table's figures". [A]
- chrome-extension/app/model.js:75: "a warning logged on every scroll" names a warn row ("warn row" in docs/vocabulary.md, quiet row and error state rows), while the code stores rows (`errorRows`). Write "a warn row logged on every scroll". [A]
- chrome-extension/app/model.js:201-204 and 184: setTableStartingLens fills in the shipped defaults with its own `Object.assign({}, DR_DEFAULTS, ...)`, so line 184's "The one place the shipped defaults fill in on a write" holds only because the comment at 199-200 calls the starting lens "not a write". Write it as `_ensureEntry(table).settings = Object.assign(getTableSettings(table), { offsetTop: lens.offsetTop, offsetOther: lens.offsetOther })`, so getTableSettings stays the one place the defaults fill in; the result is the same for the one caller (content.js:24 runs the lens choice only when `!DR_MODEL.hasTableSettings(table)`). [A]
- chrome-extension/app/model.js:219-235: setTableMaxMagnitude/setTableFingerprint and getTableMaxMagnitude/getTableFingerprint are identical apart from the field name (getters: `const entry = tableRegistry.get(table); return entry ? entry.<field> : null;`). Serve both getters from one private `entryField(table, field)` read, keeping every exported name. [A]
- docs/design.md:82: "Every write goes through a setter, and the setter of each field a view draws publishes the change" does not match two setters of fields the sidebar draws: setTableStartingLens publishes no settings notice (model.js:199-204), and setActiveLensMetrics publishes nothing on a redraw read (model.js:43-49, called without `publishes` at content.js:192). Fix the sentence to state that a setter publishes unless the redraw read's answer or the starting lens already reaches the view, or point to the comments above those setters. [A]
- chrome-extension/app/model.js:110-141: every setter creates a registry entry through _ensureEntry, so a write to a table that registerTable never ran for makes `hasTable` true, and content.js passes `DR_MODEL.hasTable` to detection as `isRegistered` (content.js:6). Such a table would read as registered with no table pillbox and no shape fingerprint. No production path is known to write to an unregistered table today, but nothing stops one; many tests write settings to bare objects without registering. Decide whether setters should require an existing entry (a behavior change for tests and any future caller) or keep the implicit entry. [B]
- chrome-extension/app/model.js:39-41: getActiveLensMetrics has no production reader (only controller-tests.js reads it); the stored figures serve only the change test inside setActiveLensMetrics, since the sidebar draws the figures from the redraw read's answer. Decide whether the model keeps the figures as readable state, as docs/vocabulary.md ("lens metrics": "The application model holds them for the active table alone") and docs/design.md:82 state, or holds only the last published record for the change test. [B]

### chrome-extension/app/bus.js (findings file)

- chrome-extension/app/bus.js:126-130 (comment on deliverLocally) and chrome-extension/tests/bus-tests.js:25 (group heading): "Delivery is synchronous" / "Same-context delivery is synchronous" use a different word from the vocabulary's event bus row, which writes "Delivery inside the publishing context is immediate"; write "immediate" in both. [A]
- chrome-extension/app/bus.js:76-78 (comment on 'state:placementFault'): "A table pillbox the view drew wrong" refers back with "the view" and does not use the vocabulary's wording; write "A failed placement check, which the table pillbox view publishes: { code, place }, ...". [A]
- chrome-extension/app/bus.js:33-36 (header): the stated reason for the load order is false. "before app/model.js, because the application model publishes through the bus" does not constrain order: app/model.js reads DR_BUS only inside its setters (model.js:46, 68, 98, 187), which run after every file loads. The files that need the bus at load are the ones that subscribe at load: table-pillbox-view.js:85, toast-view.js:80, content.js:22. "after the core folder and the lib/ packages" holds no constraint either. Rewrite as "In the content script it loads before the files that subscribe at load: the table pillbox view, the toast view, and content.js." [A]
- chrome-extension/app/bus.js:117-121 (comment on senderTabId): "The sidebar compares it with its bound tab's tab ID" names one reader, but the service worker reads meta.tabId too: background.js:177 and 181 refuse a submit from a tab, and background.js:190-191 pull a placement fault's capture from the tab that published it. Name both readers; the "a content script does not hold its own" reason applies to both. [A]
- chrome-extension/app/bus.js:166-167 (comment on sendThenAnswer): "One Chrome send. onAnswer ... receives the responder's answer" is false for the call at line 223, which passes chrome.tabs.query, whose callback value is the tab list, not a responder's answer. Rewrite as one Chrome call with a callback: onAnswer receives the callback's value, or undefined when the call throws. [A]
- chrome-extension/app/bus.js:197-200 (comment on sendToTab): "the service worker does, for the right-clicked tab" omits the service worker's capture pull, which passes the submit's or the fault's tab (background.js:76). Cut to "the service worker and the sidebar do". [A]
- chrome-extension/app/bus.js:205-207: "a silent miss, a message sent that no context receives" is inaccurate, since that branch sends nothing; cut to "returning quietly would drop the message with no error and no log row." [A]
- chrome-extension/tests/bus-tests.js:607-609 (group comment): "request() sends only to a tab, never to its own context" is false: request:submitsOn and request:submitCapture take the 'extension-pages' route (bus.js:59-60), and request() sends on that carrier (bus.js:286: `CARRIERS[TOPICS[topic].route](topic, payload, opts, callback)`). Write "request() never delivers to its own context". [A]
- chrome-extension/tests/bus-tests.js:67-70 (group comment): restates in full the depth guard's reason that bus.js:143-147 holds ("would recurse until the real call stack overflows"); point to the comment above MAX_PUBLISH_DEPTH in app/bus.js instead. [A]
- chrome-extension/app/bus.js:151 (withDepthGuard): the parameter `deliver` also runs a responder (line 311-313); rename it `run`. [A]
- chrome-extension/app/bus.js:96-98 (encodeMessage): a payload field named `topic` replaces the topic name, because Object.assign copies the payload after it, and the receiving listener then delivers under that name or drops the message. No payload uses the field today. Guarding it (throw on a payload `topic` field, or nest the payload) changes behavior and the message shape the tests pin (bus-tests.js:179-181, 366-368), so it is a product choice. [B]

### chrome-extension/core/ladder.js (findings file)

- ladder.js:141, readNumberCell doc comment: "a suffix" is the retired synonym in the magnitude suffix row's Not column ("suffix (a magnitude suffix)"); write "a magnitude suffix". [A]
- ladder.js:120, maskedRanges doc comment: "classifyCell holds every number that overlaps an entry" refers back with "an entry", a word the vocabulary retires in the sense of a classified cell, and names no referent; write "that overlaps one of these ranges". [A]
- ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false: isInRanges (ladder.js:210) is defined in core/settings.js:66, which reads setting values and is no number file. Write "come from the core folder's other files, loaded ahead of this file". [A]
- ladder.js:120-122, maskedRanges doc comment: "The identifier reader reads the text without its superscripts" names only the identifier reader, but line 132, `...getMonthDayMaskedRanges(textWithoutSuperscripts, dateTimeSpans)`, reads the month-days from that text too. Name both: "The identifier reader and the month-day read take the text without its superscripts (see classifyCell)". [A]
- ladder.js:91-94, dateTimeStretches doc comment, and the clock time row's Rule in docs/vocabulary.md ("A clock time with no AM/PM in a cell that holds one with AM/PM stays as written"): the rule applies only to the cell's own clock times (line 113, `times.filter((t) => isTimeChanged(t) && (t.meridiem || !hasMeridiemTime))`), never to the time of an ISO date-time (line 104), which findISODateTimes reads on the 24-hour clock (dates.js:279-286). Checked by running classifyCell: "Ship 2024-01-15 10:00, then 9:00 PM" gives a time stretch over " 10:00", while "Ship 10:00, then 9:00 PM" holds 10:00. State in both places that an ISO date-time's time is outside the rule. [A]
- ladder.js:208 and 212: the local `trimmedText` has one reader, isWholeCellQuoted; trim inside isWholeCellQuoted (taking the cell's text) and drop the local. [A]
- ladder.js:229-235 with ladder.js:197-198: the number reader reads the cell's whole text, date and time characters included, and then drops every number that overlaps a date or time span (isMasked), so a number whose digits touch a date through a group mark stays as written whole. Checked by running classifyCell: "2024-01-15,123" holds 123, and "12,2024-03-15" holds 12, each beside a date stretch. This breaks the design document's rule (docs/design.md:54) "every value held back holds only its own characters", and the classifyCell comment "the readers after it never read its characters". Choice: blank the date and time spans before the number read, as readDatesAndTimes already does between its own readers, so the touching number rounds (a behavior change on such cells); or keep the behavior and correct the design document and the comment to say a number that shares characters with a date or time stays as written. Recommendation: blank the spans, because it makes the code match the stated rule with one call to blankRanges, and the affected texts are rare. [B]

## Steps not followed

- Review and check subagents: the skill says to give each "this section" (section 3, section 4). I gave the reviewer section 3's review bullets, the "needs no decision" list with the two Categorize additions, and a note on later rounds, in my own prompt text, not the full text of section 3 (its fix-pass and rounds paragraphs, which govern the action subagent and the orchestrator agent, were left out). I gave the check subagent section 4 with section 3's fix-pass rules written out inline, in place of the sections' own text.

## Run facts

- Agent: Claude Code
- LLM: Claude Opus 5.5 (claude-opus-5-5). Every subagent was started as `general-purpose` with no model and no effort, so on the session's LLM and effort.
- Skill: refactor, mode `full`, run label `asx`
- Branch: `refactor/asx-20261220`, from main at 3ea677e6, no upstream, not pushed (rule 1)
- Start time: 2026-12-20T00:29:21Z
- Batch: `chrome-extension/app/model.js`, `chrome-extension/app/bus.js`, `chrome-extension/core/ladder.js` (3 files, nothing left for a next run)

## Progress

- Step 1: branch created.
- `chrome-extension/app/model.js`: find returned Group A 9, Group B 2. Action commit d9863bab. Review round 1: APPROVE, 0 defects on branch, 0 defects on main, 2 Group A, 0 Group B. Fix pass round 1 made commit c46d6ffd. Review round 2: APPROVE, 0 findings of every kind. File done.
- `chrome-extension/app/bus.js`: find returned Group A 10, Group B 1. Action returned Group A 9, Group B 1, commit aaa7b5aa. Review round 1: APPROVE, 0 findings of every kind. File done.
- `chrome-extension/core/ladder.js`: find returned Group A 6, Group B 1. Action returned Group A 6, Group B 1, commit d35d11ca. Review round 1: APPROVE, 0 defects, 1 Group A (marked as able to stay), 0 Group B. Fix pass round 1 made commit d8030205. Review round 2: APPROVE, 0 findings of every kind. File done.
- Step 3: check returned 1 defect in the branch's own changes, 0 defects on main, 1 Group A (marked as able to stay), 0 Group B. Its fix pass made commit b8a581d0.
- Step 4: cost script ran, exit 0.
- Step 5: findings and review files read.
- Step 6: findings and review files deleted.
- Step 7: skipped (rule 1: no push, no pull request).

## Commits

| Identifier | Subject |
| --- | --- |
| d9863bab | refactor: clean up chrome-extension/app/model.js |
| c46d6ffd | refactor: point the design document to the lens metrics comment |
| aaa7b5aa | refactor: clean up chrome-extension/app/bus.js |
| d35d11ca | refactor: clean up chrome-extension/core/ladder.js |
| d8030205 | test: cover an ISO date-time beside a clock time with an AM/PM |
| b8a581d0 | refactor: restore the ladder header's number files wording |

## Reviews

- `chrome-extension/app/model.js`, round 1 (commit d9863bab): APPROVE. Finding 1, Group A, low, lines should change: the new design document sentence listed two setters that publish nothing and left out the max magnitude setter, which also publishes nothing for a field the sidebar draws. Finding 2, Group A, low, lines should change: the new design document sentence restated the lens metrics reason that the branch had moved into one code comment. Both fixed in c46d6ffd: the sentence states the rule with no list and points to the comment above the lens metrics setter, now a pointed comment.
- `chrome-extension/app/model.js`, round 2 (commit c46d6ffd): APPROVE, no findings.
- `chrome-extension/app/bus.js`, round 1 (commit aaa7b5aa): APPROVE, no findings.
- `chrome-extension/core/ladder.js`, round 1 (commit d35d11ca): APPROVE. Finding 1, Group A, nit, lines can stay: the new rule that an ISO date-time's time is outside the AM/PM rule had no test. The action subagent added one test row in d8030205.
- `chrome-extension/core/ladder.js`, round 2 (commit d8030205): APPROVE, no findings.
- Check (whole branch): Finding 1, defect in the branch's own changes: the ladder header now said its names come from "the core folder's other files, loaded ahead of this file", false for the table step's file, which loads after the ladder, and at odds with two other headers that say "the core folder's number files". Fixed by restoring main's text in b8a581d0, with a rebuild. Finding 2, Group A, can stay: the manual test page's tester's notes for clock times state the AM/PM rule without the ISO date-time exception; left unmade because no row of that section's table holds an ISO date-time beside a clock time with an AM/PM.

## Test suites (run by the orchestrator agent at the branch head, b8a581d0)

- `node chrome-extension/tests.js`: 6308 passed, 0 failed.
- `node js/tests.js`: 916 passed, 0 failed.
- `node js/doc-tests.js`: 92 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 113 passed, 0 failed.
- `node scripts/build-sheets.js --check`: exit 0.
- `node scripts/comment-pointers.js --check`: 59 pointers to 40 comments passed.

The review files also report each reviewer's runs of these suites and of the vocabulary check after each commit, all passing.

## Issue drafts

None. No review held a defect on main, so no review file holds an issue draft.

## Chat reply (step 5)

**chrome-extension/app/model.js**

Decisions for you:
- Any write to a table's settings creates a registry entry for it, even for a table detection never registered. Such a table would then count as registered, with no table pillbox and no shape fingerprint. No real path does this today. Choice: make writes require a registered table (a behavior change for tests and future callers), or keep the implicit entry.
- The application model stores the active table's lens metrics, but nothing in the product reads them back; the sidebar draws them from the redraw read's answer. Choice: keep them as readable state, as the vocabulary and the design document say, or keep only the last figures, for the test of whether to publish a change.

Group A 9, Group B 2.

Judgement calls:
- The reason a redraw read stores the lens metrics without a notice, while a re-apply pass publishes one, moved to sit directly above the lens metrics setter, so two comments in the content script can point to it by name.
- The content script's comment on the re-apply pass keeps the one fact the model's comment lacks: the observer collapses a burst of page changes into one pass.
- The starting lens now fills in the shipped defaults through the same read as every other settings read. The comment calling the settings write "the one place the shipped defaults fill in on a write" stays, since the starting lens is not a write.
- The design document's sentence on setters first named the two cases where a setter publishes nothing; after review it states the rule with no list and points to the code comment.

**chrome-extension/app/bus.js**

Decision for you:
- A message's payload can carry a field named `topic`, which would replace the topic name in a message that crosses contexts, so the message goes to the wrong topic or is dropped. No payload uses that field today. Choice: guard it (reject such a payload, or nest the payload), which changes the message shape the tests pin, or leave it.

Group A 10, Group B 1 (the action subagent reported 9 Group A made).

Judgement calls:
- The event bus file's header now says it loads before "the files that call the bus at load", not only those that subscribe, because the content script also registers responders at load.
- The comment on the step that makes one Chrome call now says the call is a send or a tab query, so a reader sees why its callback value is not always a responder's answer.
- Chrome's own word "synchronously" stays inside a quoted line from Chrome's messaging guide.

**chrome-extension/core/ladder.js**

Decision for you:
- A number whose digits touch a date through a comma ("2024-01-15,123") stays as written in full, because the number reader reads the date's characters too and then drops any number that overlaps a date. The design document says every value held back holds only its own characters. Choice: blank the dates and times before reading numbers, so the touching number rounds (a behavior change on rare cells), or keep the behavior and correct the design document and the comment. The find subagent recommends blanking them, since one existing call makes the code match the stated rule.

Group A 6, Group B 1.

Judgement calls:
- The comment on masked ranges names the month-day step by its function name, since the vocabulary has no term for that step alone.
- The extension's README states the AM/PM rule for clock times in the same words as the vocabulary, so it got the same exception for an ISO date-time's time.
- The trim before the quoted-cell test now runs after the range and exclusion checks; trimming changes nothing else, so every result is the same.

Left unmade from the reviews and the check:
- Check, Group A: the manual test page's tester's notes for clock times state the AM/PM rule without the new ISO date-time exception. Left as is, because no row of that section's table holds an ISO date-time beside a clock time with an AM/PM, so the notes hold for every row they describe.
- Check, defect in the branch: the ladder header's new wording was false for one file that loads after the ladder, so the branch restores main's wording. The find subagent's point that one name the ladder calls comes from the settings file, not a number file, therefore stays open.

Totals: Group A 25, Group B 4, across 3 files; 6 commits; every review and the check approved or were resolved after fixes.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261220, mode full, 3 files (estimates)
Elapsed 35 min · 24.6M tokens · 95% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   818k    98%     1%
find                first  3     8 min   6.1M    94%     5%
action              first  3     7 min   7.2M    96%     4%
review              first  3     4 min   4.2M    94%     6%
check               first  1     2 min   2.2M    95%     4%
orchestrator agent  fixes  1     11 min  1.4M    99%     1%
action              fixes  2     1 min   1.4M    99%     1%
review              fixes  2     1 min   839k    99%     1%
check               fixes  1     <1 min  435k    99%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     21 min  20.5M   95%     5%
fixes  -     -     13 min  4.1M    99%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 231k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/app/model.js    264    3      78k               237k
chrome-extension/app/bus.js      334    2      84k               171k
chrome-extension/core/ladder.js  239    2      88k               178k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/app/model.js    264    9 A / 2 B   2.6M  2.2M    1.4M
chrome-extension/app/bus.js      334    10 A / 1 B  1.6M  3.1M    1.3M
chrome-extension/core/ladder.js  239    6 A / 1 B   1.9M  1.9M    1.5M
```

Step 9: the input held no more than the batch, so no files remain for a next run.

Findings: A 25, B 4
