## Findings

- chrome-extension/core/ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false: `isInRanges` sits in core/settings.js and `findDates`, `findClockTimes`, `findISODateTimes`, `isOrdinalSuffix`, `getEraYearMaskedRanges` sit in core/dates.js, neither a number file; write "come from the core folder's other files, loaded ahead of this file". [A]
- chrome-extension/core/ladder.js:93-94, dateTimeStretches JSDoc: "A held clock time with an AM/PM still counts for that last rule" is false for an impossible time, which the sentence before lists as held: readClockTime returns `{ impossible: true, start, end }` with no meridiem field, so line 102 (`times.some((t) => t.meridiem)`) skips it, and "12:45 - 0:30 AM" with times on rounds "12:45" (checked by running classifyCell). Narrow it to "A clock time with an AM/PM in a markup range or an address still counts for that last rule." [A]
- chrome-extension/core/ladder.js:198-199, classifyCell JSDoc: "the readers after it never read its characters" is false for the number readers: line 231 runs `extractNumbersInText(text)` over the whole text, held dates included, and line 234 drops each match that overlaps a masked range. Reword to "and no later reader takes a stretch over its characters". [A]
- chrome-extension/tests/ladder-tests.js:173-175, comment in classifyCell_superscript: '"5 %1", which the number reader reads as one number' is false: `toNumber('5 %1')` returns null (a format mark between the first digit and the last gives no number, per the number reader row of docs/vocabulary.md), and in a cell with a superscript readNumberCell (ladder.js:146) calls extractNumbersInText, which reads "5" and "1" as two matches. Reword to say extractNumbersInText reads "5" and "1", and the "1" overlaps the superscript's masked range. [A]
- chrome-extension/tests/ladder-tests.js:543-546 (and its one other user, chrome-extension/tests/detection-tests.js:4087): `bracketOpts` sets simplifyFirstRow and simplifyFirstColumn to true, which never change a result, because every caller classifies at row 1, column 1 (classifyAt, and the explicit input in detection-tests.js); replace it with DR_DEFAULTS, or keep the name as a plain alias of DR_DEFAULTS. [A]
- chrome-extension/tests/ladder-tests.js:550-572: the four IIFEs under the bracketed-number heading (bracketedNumberHoldsANegativeNumberStretch, plainNumberKeepsItsSign, bracketedWholeLinkStaysUnchanged, bracketedQuotedCellStaysUnchanged) each check classifyCell under one setup for one behavior; merge them into one case table, one row per case, under that heading, keeping each test name as its row's name, per the test rule under "Code style" in AGENTS.md. [A]

Judgement calls (from the findings file, written by the action subagent):

- Left the ladder's header sentence "come from the core folder's number files" as it was. The finding called it false because some of the names come from the settings and dates files, but the number library's own description defines "the core folder's number files" as every file from rounding.js through identifiers.js, which includes both, and the table step's header uses the same phrase. Changing only the ladder's wording would make two descriptions of one set of files disagree.
- Replaced the bracketed-number tests' special settings object with the shipped defaults in both test files that used it, and removed the object, since its two extra settings never change a result for a cell in row 1, column 1.
- Merged the four bracketed-number tests into one case table and kept each test's name as its row's name; the one test that compared only the stretches now compares the whole classification, which holds the same stretches and nothing else.

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose type with no model or effort passed, so on the session's LLM and effort.
- Mode: `full`. Branch: `refactor/asx-20261217`, from main at 9304e90, no upstream. Start time: 2026-12-17T19:14:15Z.
- Not run under benchmark rule 1: step 7 (push and pull request). No issue drafts: no review or check returned a defect on main.

## Commits

- `4e5ef14` refactor: correct comments and merge bracketed-number tests for chrome-extension/core/ladder.js

## Reviews

- Review of chrome-extension/core/ladder.js (commit 4e5ef14), round 1: **APPROVE**, no findings. The reviewer checked each changed comment against the code (the clock-time reader returns no AM/PM field for an impossible time; the in-text number reader returns "5" and "1" for "5 %1"; masked ranges drop numbers over held values), confirmed the removed settings object has no remaining reference and never changed a result at row 1, column 1, and confirmed the generated libraries match the build. Its suite run: extension 6248 passed, JavaScript 913 passed, doc examples 90 passed, plugin 112 passed, Sheets build check passed, comment pointer check passed.
- Check of the whole branch: no findings.

## Tests

Run on the branch after the check:

- `node chrome-extension/tests.js`: 6248 passed, 0 failed
- `node js/tests.js`: 913 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: passed

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

- Group B: none.
- Group A 6, Group B 0.
- Judgement calls:
  - The action subagent left one Group A finding unmade: the ladder's opening comment says the functions it calls come from "the core folder's number files". The finding called this false, because some come from the settings and dates files. The number library's own description defines "number files" as a set that includes both, and the table step uses the same phrase, so rewording the ladder alone would make two descriptions of one set of files disagree.
  - The bracketed-number tests used a special settings object whose two extra settings never change a result for the cell those tests read; the tests now use the shipped defaults, and the object is gone.
  - The four bracketed-number tests are now one case table under their heading, with each name kept; the test that compared only the stretches now compares the whole classification, which holds the same stretches.
- Reviews and the check returned no Group A or Group B findings.

Totals: 1 file, Group A 6 (5 made, 1 left unmade with its reason above), Group B 0.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 7 min · 8.4M tokens · 95% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  536k    98%     2%
find                first  1     3 min   3.6M    96%     4%
action              first  1     2 min   2.5M    96%     3%
review              first  1     1 min   831k    91%     8%
check               first  1     1 min   799k    91%     9%
orchestrator agent  fixes  1     <1 min  166k    97%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     7 min   8.3M    95%     4%
fixes  -     -     <1 min  166k    97%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 224k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    4      75k               312k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  240    6 A / 0 B  3.6M  2.5M    831k
```

## Issue drafts

None.

Findings: A 6, B 0
