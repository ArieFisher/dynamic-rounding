# Refactor pass: chrome-extension/core/ladder.js

## Findings

- chrome-extension/core/ladder.js:5-8, header comment: lists the uses of classifyTableCell as "the rounding pass, the lens preview, and the data test", but the lens metrics, the lens choice, and the capture's metrics pass also reach it through the one simplification pass (simplifyTableCells in content.js). Drop the list of uses ("classifyTableCell (lib/dr-table) calls classifyCell for each cell of a table on a page") so it cannot drift. [A]
- chrome-extension/core/ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false in part: isInRanges comes from core/settings.js, findDates, findClockTimes, findISODateTimes, isOrdinalSuffix, and getEraYearMaskedRanges from core/dates.js, and getAddressRanges, getIdentifierMaskedRanges, and matchIdentifierShape from core/identifiers.js. Write "from the core folder's other files, loaded ahead of this file". [A]
- chrome-extension/core/ladder.js:95-97, dateTimeStretches comment: "When an ISO date-time's date changes and its time is held" leaves out the case the code also covers, a time that does not change because the times switch is off. Write "and its time does not change". [A]
- chrome-extension/tests/ladder-tests.js, classifyCell_superscript, comment above the "5 %1" case: "which the number reader reads as one number" is false; toNumber("5 %1") returns null (checked in node), since a format mark between the first digit and the last gives no number. Write that the whole cell is no number, and extractNumbersInText reads "5" and "1", of which the "1" sits in the superscript's masked range. [A]
- chrome-extension/tests/ladder-tests.js, classifyCell_superscript and classifyCell_markup: the three superscript cases ("1012", "20 1015", "5 %1", each under LADDER_OPTS with hasSuperscript) check one behavior under one setup, and so do the three "inside a markup range holds no stretch" cases under dateOpts ("2024-01-15", " 14:30 ", "Jan 15, 2024"). Each set goes into one case table, one row per case, under the test-name rule in AGENTS.md. [A]
- chrome-extension/tests/source-checks-tests.js:494-496 and 505-506, comments in dateTimeSwitches_keysReachEveryReader: "content.js only calls classifyCell" and "via opts passed to classifyCell" are false; content.js calls classifyTableCell (lib/dr-table/classify.js), which calls classifyCell. Write that content.js reaches the ladder through classifyTableCell. [A]
- chrome-extension/core/numbers-in-text.js:118 getExclusionReason, read at ladder.js:212: it returns 'first-row' or 'first-column', but no product code reads the reason; the ladder reads only whether it is null. It sits among the number files although the ladder is its one caller, and it is exported on DR_NUMBER. Replacing it with a yes-or-no exclusion test in the ladder would also retire the isolated "unrecognized exclusion" test in ladder-tests.js, but it removes an output of an exported function. [B]
- chrome-extension/core/ladder.js:207 and 146, classifyCell input: hasSuperscript and superscriptRanges carry overlapping facts; the one caller that passes them (classifyTableCell in lib/dr-table/classify.js) derives hasSuperscript as "superscriptRanges is not empty, or the cell holds a <sup> element". Deriving it inside the ladder from superscriptRanges alone would drop one input, but changes classifyCell's input and the result for a cell with a <sup> element that holds no superscript range. [B]

## Steps not followed

- Section 3 says to give the review subagent its section, the "needs no decision" list, the mode, the branch, and the commit "and nothing else". Its prompt also listed the suite commands to run and asked it to check each comment claim against the code, to make the run reproducible without the skill file.
- Section 4 says to give the check subagent its section, the mode, and the branch "and nothing else". Its prompt also held the diff command and one-line definitions of the finding kinds.
- The action subagent's prompt also held the repository's commit rules (author flags, rebuild of the generated libraries, staging by name), which AGENTS.md sets and the skill does not name.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`), via Anthropic.
- Mode: full. Branch: `refactor/asx-20261216` (local only, not pushed).
- Start time: 2026-12-16T17:01:49Z.

## Commits

- `73b05ba` refactor: correct comments and fold test cases for chrome-extension/core/ladder.js
- `00f19a2` refactor: restore "number files" in the ladder header comment

## Chat reply (step 5)

### chrome-extension/core/ladder.js

Decisions for you (Group B):

- One helper returns which exclusion skipped a cell, first row or first column, but nothing in the product reads which one; the ladder only reads whether a cell is excluded. A yes-or-no test inside the ladder would be simpler and retire one isolated test. It removes an output from a shared function the Sheets library also carries, so it needs your call. Recommendation: make the change; no caller reads the reason.
- The ladder takes two inputs about superscripts that overlap: "does the cell hold a superscript" and "where are the superscript spans". The page caller sets the first one when the spans exist or when the cell holds a superscript tag. Deriving the first from the second would drop an input, but a cell with a superscript tag and no span would read differently. Recommendation: keep as is until a test page section shows such a cell.

Counts: Group A 6, Group B 2.

Judgement calls the action subagent made:

- In the date-time comment it wrote "its time does not [change]" so one phrase covers both a held time and a time whose switch is off.
- The folded superscript and markup-range test cases kept their test names; the other markup-range tests use other setups and stayed separate.
- It left the table step file's header comment ("number files") alone, as outside this file and still true.

Review result on one Group A cleanup: the find subagent called the header's "number files" phrase partly false, but the number library defines that phrase as the span from the rounding file through the identifiers file, which covers every file the ladder reads from. The review blocked the rewrite, and the orchestrator agent restored the original phrase in `00f19a2`. So 5 of the 6 Group A cleanups stand.

Totals: 1 file, Group A 6 (5 kept, 1 reverted after review), Group B 2.

## Reviews

- Review round 1 of `73b05ba`: **BLOCK**. One finding: `chrome-extension/core/ladder.js:18-19` (and its copies in the two generated libraries), minor, defect in the branch's own changes: "number files" was correct (the number library's index defines it as rounding.js through identifiers.js, which covers every name the ladder calls); "other files, loaded ahead of this file" is partly false because `core/table.js` loads after the ladder. Fix: revert the sentence. Every other change verified Group A. No defect on main, no Group B.
- Fix: `00f19a2` restored the sentence and rebuilt the generated libraries.
- Review round 2 of `73b05ba` + `00f19a2`: **APPROVE**. No findings.
- Check subagent over the whole branch: **No findings.**

## Tests

Run after the fix commit (and by the reviewer in both rounds, same results):

| Suite | Result |
| --- | --- |
| `node chrome-extension/tests.js` | 6250 passed, 0 failed |
| `node js/tests.js` | 907 passed, 0 failed |
| `node js/doc-tests.js` | 90 passed, 0 failed |
| `node claude-code-plugin/tests.js` | 112 passed, 0 failed |
| `node scripts/build-sheets.js --check` (reviewer) | exit 0 |

## Issue drafts

None. No review or check returned a defect on main.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 7 min · 5.4M tokens · 93% cached · 6% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  525k    98%     2%
find                first  1     2 min   2.2M    94%     5%
action              first  1     1 min   734k    90%     10%
review              first  1     1 min   846k    91%     9%
check               first  1     <1 min  499k    86%     14%
orchestrator agent  fixes  1     2 min   497k    98%     1%
review              fixes  1     <1 min  169k    98%     2%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     5 min  4.8M    92%     7%
fixes  -     -     2 min  667k    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 219k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    4      74k               306k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  240    6 A / 2 B  2.2M  734k    846k
```

Findings: A 6, B 2
