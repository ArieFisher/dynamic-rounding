# Refactor pass: chrome-extension/core/ladder.js

## Findings

- ladder.js:61-62, 73-74 (doc comment and `heldRanges` parameter of readDatesAndTimesHoldingRanges): "held range" is a coined term found in no vocabulary row; the masked range row already names the two spans ("markup ranges and addresses"), and classifyCell's comment at 222-225 calls the same spans "a link" and "an address". Reword the comment to "a markup range or an address" and rename the local parameter to `markupAndAddressRanges` (local name only, no exported name changes). [A]
- ladder.js:24 `isWholeCellQuoted`: the vocabulary term is "quoted cell"; the name `isQuotedCell` would match it. The function is a global of the pasted Sheets library, and code outside the repository could call it, so the rename fails condition 4 of the "needs no decision" list. [B]
- ladder.js:5-8 (header): the list of what classifyTableCell serves ("the rounding pass, the lens preview, and the data test") is incomplete: the same pass with nothing written also serves the lens metrics, the lens choice, and the capture (readDatasetMetrics in content.js). Cut the list to "calls classifyCell for every page cell", so it cannot go stale again. [A]
- ladder.js:18-19 (header): "the core folder's number files" is inaccurate: the bare names also come from settings.js (isInRanges) and dates.js. Write "the core folder's files loaded ahead of this file". [A]
- ladder.js:119-120 (maskedRanges comment): "classifyCell holds every number that overlaps an entry" is not exact: isMasked tests an identifier range against a match's digits up to its "E" only. "Entry" is also a retired synonym (in the classified-cell sense) and reads ambiguously here. Reword to "every number that overlaps one stays as written (isMasked)". [A]
- ladder.js:211-213: three consecutive early returns of `{ stretches: [] }` (range expression, exclusion, quoted cell) can be one `if (a || b || c) return { stretches: [] };`. Same order of evaluation, same result. [A]
- ladder.js:226, 128, 151 (classifyCell, maskedRanges, readNumberCell): each cell runs the identifier scan (findIdentifiers in identifiers.js) up to three times: once for addresses, once for the masked ranges, and once more for the whole-cell shape test, on every classification pass, the re-apply observer's passes included. One scan per cell could feed all three, but the three calls read different texts (blanked superscripts, trimmed text) and different `digitsSpanPieces` values, so equivalence needs a decision and its own tests. [B]

Judgement calls (from the findings file's `## Judgement calls` section):

- Renamed the local helper that tests a value against those spans along with the parameter, so the old "held range" wording leaves the function entirely; the "isHeld" flag on each value stays, since other code reads it.
- Left a similar "number files" phrase in the table step file untouched, since that file is outside this pass.

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose type on the session's own LLM and effort, with no model or effort passed.
- Mode: full. Branch: `refactor/asx-20261216` (local only, not pushed). Start time: 2026-12-16T17:01:50Z.

## Commits

- `b640dfc` refactor: tidy chrome-extension/core/ladder.js
- `236c25a` refactor: scope the ladder header to the cells classifyTableCell classifies

## Reviews

- Review of `b640dfc` (one round): **APPROVE**, no findings. The reviewer checked that the joined early returns keep the order and result, that the renamed parameter and helper are private to their function, and each new comment against the code.
- Check subagent (whole branch): one finding. The new header comment "classifyTableCell calls classifyCell for every page cell" is false: classifyTableCell skips a cell whose piece layout no longer matches its record, and the data test stops at the first cell that counts, within the cell budget. Kind: a defect in the branch's own changes, comment only. Fixed in `236c25a` as "for each page cell it classifies", then the suites ran again.

## Tests

Run after the fix in `236c25a` (the review ran the same suites on `b640dfc`, with the same counts):

- Sheets build check (`node scripts/build-sheets.js --check`): passes.
- JavaScript suite (`node js/tests.js`): 907 passed, 0 failed.
- Doc-example suite (`node js/doc-tests.js`): 90 passed, 0 failed.
- Extension suite (`node chrome-extension/tests.js`): 6250 passed, 0 failed.
- Plugin suite (`node claude-code-plugin/tests.js`): 112 passed, 0 failed.
- Python suite: not run; no Python file changed.

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

Decisions for you (Group B):

- One function's name, the test for a cell wrapped in double quotes, does not use the product term "quoted cell". Renaming it would match the vocabulary, but the function is visible in the library people paste into Google Sheets, so an outside formula or script could call it by the old name. Recommendation: rename it only if you accept that risk.
- Each cell runs the scan for identifiers (phone numbers, addresses, and similar) up to three times per pass, the re-apply passes included. One scan could feed all three uses, but the three uses read slightly different text, so merging them needs its own tests and a check that nothing changes. Recommendation: leave it unless page passes become slow.

Counts: Group A 5, Group B 2.

Judgement calls the action made:

- It renamed a small helper together with the parameter, so the coined term "held range" leaves that function entirely. A per-value flag with the same word stays, because other code reads it.
- It left a similar inaccurate phrase in the table step's file alone, because that file is outside this pass.

Totals: 1 file, Group A 5, Group B 2, 2 commits, no file failed.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 4 min · 4.0M tokens · 92% cached · 8% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  371k    97%     2%
find                first  1     2 min   1.7M    94%     6%
action              first  1     1 min   743k    90%     9%
review              first  1     1 min   352k    81%     18%
check               first  1     <1 min  400k    85%     15%
orchestrator agent  fixes  1     <1 min  400k    98%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     4 min   3.6M    91%     8%
fixes  -     -     <1 min  400k    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 146k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    3      73k               225k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  240    5 A / 2 B  1.7M  743k    352k
```

## Issue drafts

None. No review or the check found a defect on main.

## Remaining files

None. The input held one file.

Findings: A 5, B 2
