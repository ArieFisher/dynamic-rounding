# Refactor run: chrome-extension/core/ladder.js

## Findings

- ladder.js:61-79, 99-101: "held range", `heldRanges`, `isInHeldRange`, and the `isHeld` field name a concept `docs/vocabulary.md` does not define (the markup ranges and addresses whose dates and times stay as written), and "held" sits next to the retired synonym "held cell"; name the ranges by what they hold (e.g. `markupAndAddressRanges`, "a markup range or an address") and the field by its effect (e.g. `staysAsWritten`), internal names only [A]
- ladder.js:95-97: the comment says the date stretch covers the separator when "its time is held", but the code covers it whenever the time does not change (`isTimeChanged` false), which includes the times switch off ("2025-11-26T24:00" with times off, ladder test classifyCell_times); write "its time stays as written" [A]
- ladder.js:199-200: "dateTimeStretches holds the rules that hold a date or a time, and the filters below hold a number" uses "hold" for "contains" and for "keeps as written" in one sentence; reword the second sense to "keep ... as written" [A]
- ladder.js:120: "every number that overlaps an entry" uses "entry", a retired synonym (classified cell sense), for a list item; write "a range" [A]
- chrome-extension/tests/source-checks-tests.js:494-496 and 505-506: the comments say content.js "only calls classifyCell" and passes opts to classifyCell; content.js calls classifyTableCell (lib/dr-table/classify.js), which calls classifyCell; correct both comments [A]
- ladder.js:5-8: the header lists classifyTableCell's uses as "the rounding pass, the lens preview, and the data test", but the same pass (content.js simplifyTableCells and readDatasetMetrics) also serves the re-apply pass, the lens metrics, the lens choice, and the capture; replace the list with "for each page cell" so it cannot drift [A]
- ladder.js:18-19: "The bare names the ladder calls come from the core folder's number files" is inaccurate: they also come from dates.js (findDates, findClockTimes, isOrdinalSuffix, getEraYearMaskedRanges) and settings.js (isInRanges); write "the core folder's other files" [A]
- ladder.js:165-173: the isMasked comment runs nine lines and restates the extractNumbersInText behavior the ladder tests already show ("leadingZeroIdentifiersAndExponents"); keep the reason (an exponent "E" appears only when toNumber reads the whole cell, where the identifier scan reads the exponent "05" as a leading-zero identifier) and drop the restated cases [A]
- chrome-extension/tests/ladder-tests.js:54-63: the classifyCell_unknownExclusionFailsClosed comment runs ten lines, mostly scope mechanism; see the getExclusionReason finding below [A]
- ladder.js:174-179: isMasked wraps each range in a one-element array to call overlapsMaskedRange inside its own `some`; compare the range directly (`match.index < range.end && (range.isIdentifier ? digitsEnd : end) > range.start`) [A]
- ladder.js:141-146 and 230-232: readNumberCell's `hasSuperscript` branch repeats classifyCell's own extractNumbersInText fallback, and makes readNumberCell's doc ("read through the whole-cell shapes first") false for that branch; fold it into classifyCell's condition (`dateTimeSpans.length > 0 || hasSuperscript`), move the superscript comment there, and drop the `hasSuperscript` parameter from readNumberCell [A]
- ladder.js:212 with core/numbers-in-text.js:118: getExclusionReason returns 'first-row' or 'first-column', but no production code reads the string; classifyCell reads only its truthiness, and the test classifyCell_unknownExclusionFailsClosed (ladder-tests.js:52-70) builds an isolated scope to check that a truthy string is truthy; return a boolean (e.g. isExcluded), update the exclusionByPosition table in number-tests.js, and remove the isolated-scope test [A]
- chrome-extension/tests/ladder-tests.js:547-572: four IIFEs (bracketedNumberHoldsANegativeNumberStretch, plainNumberKeepsItsSign, bracketedWholeLinkStaysUnchanged, bracketedQuotedCellStaysUnchanged) check one behavior of classifyAt under bracketOpts, under one group heading, one test each; merge into one case table [A]
- chrome-extension/tests/ladder-tests.js:3-80 and 171-197: classifyCell_outOfRange, classifyCell_firstRow, classifyCell_firstColumn, and classifyCell_quoted check one behavior (a whole-cell gate leaves a cell with no stretch) as separate pairs, and classifyCell_superscript holds three rows of one behavior as three separate tests; each set can be one case table, and the IIFEs before line 219 sit under no test group heading [A]
- ladder.js:227 with core/numbers-in-text.js:136: text inside double quotes keeps its numbers as written but not its dates and times ('Shipped "2020-01-01" and 4,236' changes the date, checked by running classifyCell), while a wholly quoted cell, a markup range, and an address keep every value; decide whether quoted text inside a cell should keep its dates and times too (add the quote ranges to the ranges whose dates and times stay as written), which changes what the user sees and the masked range row's rule [B]

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose subagent type, on the session's own LLM and effort, with no model or effort passed.
- Skill: `refactor`, mode `full`, run label `asx`. Batch: `chrome-extension/core/ladder.js` (1 file; nothing left for a next run).
- Branch: `refactor/asx-20261216`, made from the latest `origin/main` (ea7f4fa) with no upstream. Start time 2026-12-16T15:09:23Z.

## Chat reply (step 5)

### chrome-extension/core/ladder.js

Group B (a decision for the product manager):

- Text inside double quotes in a cell keeps its numbers as written, but its dates and times still change. For example, in 'Shipped "2020-01-01" and 4,236' the date simplifies (checked by running the classifier). A cell that is wholly quoted, a link or code span, and a web address keep every value, dates and times included. The decision: should quoted text inside a cell also keep its dates and times? Doing so changes what users see in such cells and the rule for masked ranges in the vocabulary. Recommendation: yes, for one consistent meaning of "quoted".

Counts: Group A 14, Group B 1.

Judgement calls the action step made, in plain language:

- It gave the internal step that marks dates and times inside links, code spans, and addresses a name that says what it does, and named its flag "stays as written".
- It replaced every other use of "held" in the ladder's comments with "stays as written", since they all mean the same thing.
- After moving the superscript case into the main classifier, it reworded the moved comment, and the helper's description now says it reads cells with no date, time, or superscript.
- The exclusion check (first row, first column) now returns a plain yes or no; its test table now expects yes and no, and each test name ends "excluded" or "not excluded".
- It added a test group heading for the switch and markup tests at the top of the ladder tests, and moved the superscript tests under their own heading.
- It left the historical records (sprint plans, research notes) that use the old names unchanged.

Reviews and the check returned no Group B finding.

Totals: 1 file, Group A 14, Group B 1. One Group A cleanup (writing the overlap test out in place of the shared helper) was reverted after review.

## Commits

- `ca68693` refactor: tidy the classification ladder (chrome-extension/core/ladder.js)
- `b30f119` refactor: reuse the overlap test in the ladder's isMasked
- `ee470d6` refactor: head the ladder's mixed-text tests by their behavior

## Reviews

### Review of chrome-extension/core/ladder.js, round 1 (commit ca68693): BLOCK

1. `chrome-extension/core/ladder.js:168`, `isMasked`. Low severity. A defect in the branch's own changes (fix is Group A): the commit wrote out the formula of `overlapsMaskedRange` (`core/numbers-in-text.js:139`) in place of calling it, a second copy that breaks "Collapse a path before opening a second one". Fix: call `overlapsMaskedRange([range], …)` again. Done in b30f119 (the cleanup reverted to its text on main).
2. `chrome-extension/core/ladder.js:19`, header comment. Low severity. A defect in the branch's own changes (fix is Group A): "come from the core folder's other files, loaded ahead of this file" is false, since `core/table.js` loads after the ladder. Fix: "come from the core files loaded ahead of this file". Done in b30f119.

The reviewer confirmed every behavior change in ca68693 is Group A: the superscript fold, `isExcluded` (same truth value, all callers updated, no caller outside the repository), the `isHeld` rename (no reader), the removed fail-closed test, and the merged case tables.

### Review of chrome-extension/core/ladder.js, round 2 (commits ca68693 and b30f119): APPROVE

No findings.

### Check (whole branch, after round 2)

1. `chrome-extension/tests/ladder-tests.js:27`. A defect in the branch's own changes: the new heading "A cell's stretches follow its switches and its markup ranges" also covered `classifyCell_mixedText` and `classifyCell_unitNumbers`, which do not test that behavior, and the "4.911tn" superscript row sat outside the new superscript case table. Fixed in ee470d6: a heading "A number among words or in a unit number holds its own stretch" above the mixed-text tests, and the "4.911tn" row moved into the superscript case table (same test name). Suites rerun, all pass.

## Tests

Run after the last commit (ee470d6), and after each fix:

- `node chrome-extension/tests.js`: 6249 passed, 0 failed
- `node js/tests.js`: 907 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0
- `scripts/check-vocab.sh --range origin/main HEAD`: passed

The Python suite and the test page check were not run: the change touches no Python and no extension behavior on a page.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 14 min · 10.5M tokens · 95% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   517k    98%     2%
find                first  1     4 min   3.9M    96%     3%
action              first  1     3 min   2.5M    95%     4%
review              first  1     2 min   1.7M    94%     5%
check               first  1     1 min   774k    90%     10%
orchestrator agent  fixes  1     3 min   840k    98%     2%
review              fixes  1     <1 min  293k    98%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     11 min  9.4M    95%     4%
fixes  -     -     3 min   1.1M    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 215k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  235    4      72k               302k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  235    14 A / 1 B  3.9M  2.5M    1.7M
```

## Issue drafts

None. No review or the check returned a defect on main.

## Steps not followed as written

- Step 7 (push the branch and open a pull request): skipped under benchmark rule 1. The branch `refactor/asx-20261216` holds the three commits locally only.
- Section 3, filing a `[follow-up]` issue for each defect on main: no defect on main was found, so nothing was drafted.
- Chat replies (steps 5, 8, 9): written to this file in place of chat, under benchmark rule 3. Step 9 has nothing to list: the input held one file.
- The action subagent returned "Group A: 12" while its findings file held 14 Group A lines; checking the commit showed all 14 cleanups made, so the counts above use 14.
- Commit author: the skill's attribution rule in `AGENTS.md` (author set to the person who started the session, no agent trailer) was followed, which overrides the session's default Co-Authored-By trailer.

Findings: A 14, B 1
