# Refactor run: chrome-extension/core/ladder.js

## Findings

# Findings: chrome-extension/core/ladder.js (asx-20261217, mode full)

## Vocabulary and Rules

- chrome-extension/core/ladder.js:18-19: the header calls the files that define the ladder's bare names "the core folder's number files", but they include settings.js (isInRanges), dates.js (findDates, findClockTimes, isOrdinalSuffix), and identifiers.js (getAddressRanges, matchIdentifierShape); the vocabulary's term for them is "shared library files" (core folder row). Reword to "come from the other shared library files in the core folder, loaded ahead of this file". [A]
- chrome-extension/tests/ladder-tests.js:61-62: the comment calls the files numberTextCode joins "the number library files", but setup.js:99-104 names them the core files settings.js through write-back.js, and the vocabulary's "number library" is the DR_NUMBER package (lib/dr-number). Reword to "the core files numberTextCode joins". [A]

## Comments

- chrome-extension/core/ladder.js:5-6: the header lists the content script's uses of classifyCell as "the rounding pass, the lens preview, and the data test", but the same classification pass with nothing written (content.js:565 readDataset, through simplifyTableCells at content.js:826-827) also serves the lens metrics, the lens choice, and the capture (content.js:576-580). A caller list here drifts; cut it to "classifyTableCell (lib/dr-table) calls classifyCell for each cell of a page table". [A]
- chrome-extension/core/ladder.js:75, 100-101: the field isHeld is set only on a value in a held range (a markup range or an address), while the comments at 93-95 ("its time is held") and 198 ("A value held stays as written") use "held" for any value that stays as written, including an impossible value, a switch turned off, and the AM/PM rule. Rename the field to isInHeldRange, the name of the predicate that sets it (line 74), so one name stands for one thing. The field never leaves the ladder: dateTimeStretches drops every value that carries it, and no other file reads it (grep). [A]
- chrome-extension/core/ladder.js:199-200: "dateTimeStretches holds the rules that hold a date or a time, and the filters below hold a number" uses "holds" in the state-verb sense (contains) and "hold" in the keep-as-written sense in one sentence. Reword the first to "contains the rules that hold a date or a time". [A]
- chrome-extension/tests/source-checks-tests.js:495-497 and 505-507: the comment says the date and time option reads "(and every other classification-ladder rule) live in core/ladder.js; content.js only calls classifyCell" and that content.js passes opts "to classifyCell". content.js calls classifyTableCell (content.js:826-827), which calls classifyCell (lib/dr-table/classify.js:95), and ladder rules such as getExclusionReason and touchesSwitchedOffSign live in core/numbers-in-text.js. Correct the comment: the ladder in core/ladder.js reads simplifyDates and simplifyTimes, and content.js passes the table settings through classifyTableCell. [A]

## Technical Debt

- chrome-extension/tests/ladder-tests.js:124-155 (classifyCell_markup): nine separate eq calls check one behavior of classifyCell (a value in a markup range stays as written and the cell's other values still read) under near-identical setups; under the test-name rule in AGENTS.md they share one case table, one row per case: [text, extra ladder input, expected stretch texts], run under dateOpts (it differs from LADDER_OPTS only in simplifyTimes, which none of the number rows reads). [A]
- chrome-extension/core/ladder.js:52, 79: findDates returns null for a text with no date (dates.js:161, 177, 194), so both ladder call sites, and the test helper roundDateText (tests/helpers.js:64), add `|| []`. Returning [] would remove the fallbacks, but it changes an exported function's output that number-tests.js:275, 424 check as null, so the change needs every caller and test updated together. [B]

## Architecture

- chrome-extension/core/ladder.js:128, 151: for a cell with no date or time, the identifier reader (findIdentifiers, identifiers.js:271) scans every shape twice: once for getIdentifierMaskedRanges over textWithoutSuperscripts, once for matchIdentifierShape over trimmedText with digitsSpanPieces, on every rounding pass and re-apply pass, up to the cell cap. One scan could serve both, but the two calls read different texts (blanked and untrimmed against trimmed) and digitsSpanPieces adds identifiers through fillsOnly, so the merge needs a proof that every fillsCell and inText result stays the same. Recommendation: leave as is unless a pass-target debug row shows the ladder's cost. [B]

## Judgement calls

- Left the two "number files" wordings as they were (the ladder header and the ladder test comment). The number library package's own header defines "the core folder's number files" as rounding.js through identifiers.js, which covers settings.js, dates.js, and identifiers.js, and the same phrase appears in two other files; so both comments were already accurate, and changing one copy would have made the wording uneven.
- In the markup-range case table, every row runs with Dates and Times on. The number rows read no time, so their results are the same as before. Rows now check the text of each stretch, not the full stretch record; the date rows that used to check a year or a position now check the stretch's text ("2024", "2024-03-15"), which shows the same result.
- Renamed the internal field that marks a date or time inside a link or an address to match the check that sets it, "is in held range". It never leaves the ladder, so no caller changes.

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose type with no model or effort passed, so on the session's LLM and effort.
- Mode: `full`. Branch: `refactor/asx-20261217`, from the latest `main` (9304e90), no upstream. Start time: 2026-12-17T19:14:09Z.
- Batch: `chrome-extension/core/ladder.js` (one file; nothing left for a next run).
- Skipped under the benchmark rules: step 7 (push and pull request).

## Commits

- `745b77dfaeed8ccd6ee13484910d6a04a495c208` refactor: tidy chrome-extension/core/ladder.js (action subagent; author set to the repository owner afterwards)
- `822f7bb02968ae806401c8c5cd58853f0cc98b4d` test: check each stretch kind in the markup range case table (orchestrator agent's fix for review round 1)

## Reviews

### Review of chrome-extension/core/ladder.js, round 1: BLOCK

1. Defect in the branch's own changes, medium. In the new `classifyCell_markup` case table in `chrome-extension/tests/ladder-tests.js`, the row for "2023-01-01 2024" compared the stretch's text alone. The old assertion also checked the stretch's kind and year. A planted bug that makes the ladder read the bare year "2024" as a number stretch in place of a date stretch passed the new row. Fix: hold each stretch's kind beside its text.
   - Action: fixed in 822f7bb. Each expected stretch now holds its kind and text, and the test name says "date stretch" or "number stretch". With the reviewer's planted bug in the ladder, the "2023-01-01 2024" row now fails (checked by planting it and reverting).
2. Group A, nit, marked as lines that can stay. Inside `readDatesAndTimesHoldingRanges` in `chrome-extension/core/ladder.js`, a local function and the renamed field share the name `isInHeldRange`.
   - Action: left unmade; the reviewer marked it as lines that can stay.

### Review of chrome-extension/core/ladder.js, round 2: APPROVE

No new findings. All suites pass with both commits.

### Check of the whole branch

No findings.

## Test suites

Run after the fix commit, by the orchestrator agent, and again by the reviewer in round 2:

- Extension suite (`node chrome-extension/tests.js`): 6,248 passed, 0 failed.
- JavaScript suite (`node js/tests.js`): 913 passed, 0 failed.
- Doc-example suite (`node js/doc-tests.js`): 90 passed, 0 failed.
- Plugin suite (`node claude-code-plugin/tests.js`): 112 passed, 0 failed.
- Sheets build check (`node scripts/build-sheets.js --check`): no difference.
- Comment pointer check (`node scripts/comment-pointers.js --check`): 58 pointers to 39 comments passed.

The Python suite was not run: the change touches no Python file.

## Issue drafts

None. No review or the check returned a defect on main.

## Chat reply (step 5)

### chrome-extension/core/ladder.js

Group A: 7, Group B: 2.

Decisions for you (Group B):

- **Date search returns "nothing" as an empty value instead of an empty list.** The function that finds dates in a cell answers "no dates" with an empty value, so each place that calls it has to turn that into an empty list itself (two places in the classification ladder, one test helper). Answering with an empty list would remove those extra steps. The cost: it changes what a shared function returns, so every caller and two existing tests change with it. Recommendation: make the change in its own small pull request, since the gain is small but real and the risk is contained to the callers the search finds.
- **Each cell with no date is scanned twice for identifiers.** For such a cell, the ladder runs the search for phone numbers, addresses, and other identifier shapes twice: once to find spans to leave alone, and once to test whether the whole cell is one identifier. One scan could serve both, but the two scans read slightly different versions of the cell's text, so merging them needs proof that no cell's result changes. Recommendation: leave it as is unless a debug row shows a re-apply pass running past its time target.

Judgement calls the action subagent made:

- It left two comments that call the core files "the number files" as they were. The package's own header defines that phrase to cover those files, and the same phrase appears in two other places, so the comments were already accurate and changing one copy would make the wording uneven. (These were two of the seven Group A findings, so five of the seven were made.)
- It merged nine separate tests of "a value inside a link or code span stays as written" into one table of cases, all run with dates and times on. The number cases read no time, so their results are unchanged. The review found that the merged table had stopped checking whether a found value was a date or a number; that check is now back in every case.
- It renamed the internal marker for "a date or time inside a link or an address" so that "held" alone keeps its wider meaning (any value left as written). The marker never leaves the ladder, so nothing else changes.

Group A finding from a review, left unmade: a local function and the renamed marker share the same name inside one function. The reviewer marked it as fine to stay, and it reads clearly.

Totals: 1 file, Group A 7 (5 made, 2 left as already accurate), Group B 2; review 1 Group A left unmade; 0 issues.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 11 min · 10.5M tokens · 96% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  532k    99%     1%
find                first  1     4 min   4.0M    96%     3%
action              first  1     2 min   2.8M    96%     3%
review              first  1     1 min   998k    92%     7%
check               first  1     1 min   720k    90%     9%
orchestrator agent  fixes  1     2 min   1.1M    99%     1%
review              fixes  1     <1 min  259k    98%     1%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     8 min  9.1M    95%     4%
fixes  -     -     3 min  1.4M    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 224k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    4      75k               308k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  240    7 A / 2 B  4.0M  2.8M    998k
```

The findings file was deleted after this report (step 6).

Findings: A 7, B 2
