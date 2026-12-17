# Refactor pass: chrome-extension/core/ladder.js

## Findings

- chrome-extension/core/ladder.js:11, header comment: "its row and column" names the column loosely; the vocabulary term for the column a rule gates a cell by is "grid column" (the classified cell row, and core/table.js:21 "the cell's grid column"). Change to "its row and grid column". [A]
- chrome-extension/core/ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is not accurate: the ladder calls isInRanges from core/settings.js and getAddressRanges, matchIdentifierShape, and getIdentifierMaskedRanges from core/identifiers.js, which are no number files, and "number library" in the vocabulary stands for lib/dr-number. Change to "come from the core folder's files loaded ahead of this file". The same phrase sits in core/table.js:15; correct it in the same cleanup under the search rule of "Documents track behavior". [A]
- chrome-extension/core/ladder.js:5-6, header comment: "classifyTableCell (lib/dr-table) calls classifyCell for the rounding pass, the lens preview, and the data test" lists only some of the page's uses (the same pass also serves the lens metrics, the lens choice, and the capture's metrics pass, content.js:566-595), so the list goes stale. Cut it to "classifyTableCell (lib/dr-table) calls classifyCell on a page". [A]
- chrome-extension/core/ladder.js:95-97, dateTimeStretches comment: "When an ISO date-time's date changes and its time is held, the date stretch covers the separator too" is false when the times switch is off: the time is then not held under the comment's own definition (lines 90-94), yet the date stretch still covers the separator (code line 105-108: `if (timeStretches.length > 0) ...` else separator; test ladder-tests.js:118 '"2025-11-26T24:00" holds one date stretch over the date and the "T" when simplifyTimes is false', and LADDER_OPTS has simplifyTimes false). Change "its time is held" to "its time does not change". [A]
- chrome-extension/core/ladder.js:198-199, classifyCell comment: "A value held stays as written and takes no stretch, and the readers after it never read its characters" is false for numbers: line 230-232 runs extractNumbersInText (or readNumberCell) over the whole text, held dates and times included, and line 234 `.filter((m) => !isMasked(masked, m))` drops the overlapping numbers afterwards. Change to "and no other stretch covers its characters". [A]
- chrome-extension/tests/source-checks-tests.js:495-497 and 505-507, comments in dateTimeSwitches_keysReachEveryReader: "every other classification-ladder rule live in core/ladder.js; content.js only calls classifyCell" and "content.js references them only transitively (via opts passed to classifyCell)" are false: content.js:827 calls classifyTableCell, and lib/dr-table/classify.js:95 calls classifyCell; getExclusionReason and touchesSwitchedOffSign, ladder rules, live in core/numbers-in-text.js:118 and :316. Reword to state that the ladder is the one reader of the two keys, and that content.js passes the options through classifyTableCell. [A]
- chrome-extension/tests/ladder-tests.js:55-63, comment in classifyCell_unknownExclusionFailsClosed: nine lines for two facts (the ladder holds no stretch for any non-null exclusion reason, and the stub must be declared after the real function in an isolated scope because classifyCell calls getExclusionReason as a bare name). Cut the words and keep both facts, e.g. "getExclusionReason returns 'first-row', 'first-column', or null today; classifyCell holds no stretch for any other non-null reason a future exclusion returns. classifyCell calls getExclusionReason as a bare name, so the stub sits in an isolated scope, declared after the real one, where the last declaration wins." [A]
- chrome-extension/tests/ladder-tests.js:550-572: four one-case IIFEs (bracketedNumberHoldsANegativeNumberStretch, plainNumberKeepsItsSign, bracketedWholeLinkStaysUnchanged, bracketedQuotedCellStaysUnchanged) check one function, classifyCell, under one setup, bracketOpts, under one group heading; merge them into one case table of [text, extra ladder input, expected classification] rows, keeping each test name, as the test rule under "Code style" asks. bracketOpts is also read by detection-tests.js:4087, so it stays. [A]
- chrome-extension/core/ladder.js:226, 128, 151: classifyCell runs findIdentifiers (core/identifiers.js) up to three times per cell: getAddressRanges on the text without superscripts (address shape alone), getIdentifierMaskedRanges on the same text (every shape), and, in a cell with no date or time, matchIdentifierShape on the trimmed text with digitsSpanPieces. The rounding pass runs it for every cell on every pass. One scan could feed all three, but the scans read different texts (blanked versus trimmed) and different flags (digitsSpanPieces), so merging them needs a new identifiers.js function and a proof that the trimmed and the blanked text give the same identifiers; a decision on whether the saving is worth that change. [B]

Judgement calls (from the findings file's `## Judgement calls` section):

- Left the "number files" phrase in the ladder's header and in the table step's header as it was. The number library's own header defines the number files as every core file from rounding.js through identifiers.js, which takes in the settings and identifier files the ladder calls, so the phrase was already accurate.
- Worded the held-value sentence in the classifyCell comment as "it takes no stretch, and no number stretch overlaps it", not the suggested "no other stretch covers its characters". A number held because it sits inside a changed date does have that date's stretch over it, so the suggested wording would also have been false.
- In the date and time switch source check, put the corrected fact in the opening comment and deleted the second comment, which restated the checks below it and repeated the same fact. The opening comment says the ladder is the one file that applies the two keys to a cell, since the sidebar and the settings file also mention them.

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose type with no model or effort passed, so on the session's own LLM and effort.
- Mode: `full`. Branch: `refactor/asx-20261217`, from the latest main, with no upstream. Start time: 2026-12-17T19:14:00Z.
- Batch: `chrome-extension/core/ladder.js` (one file; no files left for a next run).
- Skipped under the benchmark rules: the push and the pull request (step 7). No review or check returned a defect on main, so no issue would have been filed.

## Commits

- `7d1a0d2d910083e9d09803a126c3b3b8f62fdc3c` refactor: correct and tighten comments around chrome-extension/core/ladder.js

## Reviews

- Review of `chrome-extension/core/ladder.js` (commit 7d1a0d2), round 1: **APPROVE**. Findings: none (no defect in the branch's own changes, no defect on main, no Group A, no Group B). The reviewer checked each changed comment against the code: `classifyTableCell` is the extension's only caller of `classifyCell` and passes the grid column; the ISO date-time separator branch runs whenever no time stretch exists; every date and time span goes into the masked list so no number stretch overlaps a held value; `getExclusionReason` returns only 'first-row', 'first-column', or null; only the ladder applies the two date and time switch keys to a cell. The merged case table keeps every test name.
- Check of the whole branch: **No findings.**

## Test suites

Run by the action subagent after each cleanup, by the review subagent, and again by the orchestrator agent after the check:

- `node chrome-extension/tests.js`: 6248 passed, 0 failed.
- `node js/tests.js`: 913 passed, 0 failed.
- `node js/doc-tests.js`: 90 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed.
- `node scripts/build-sheets.js --check`: passed (the Sheets library and the plugin library match the build).
- `node scripts/comment-pointers.js --check` (review subagent): 58 pointers to 39 comments passed.
- `scripts/check-vocab.sh` on the commit (review subagent): passed.

## Issue drafts

None. No review or check returned a defect on main.

## Reply (step 5)

**chrome-extension/core/ladder.js**

Group B, a decision for you:

- Each cell runs the identifier search up to three times on every rounding pass: once for addresses, once for every identifier shape that masks numbers, and once, in a cell with no date or time, to test whether the whole cell is one identifier. One search could feed all three, but the three read slightly different text (with superscripts blanked versus trimmed) and one passes an extra option, so merging them needs a new shared function and a proof that the texts give the same results. The decision is whether the saved work justifies that change. My recommendation: leave it until a pass on a large table measures slow, since no slowness has been reported and the change touches the reader every platform shares.

Counts: Group A 8, Group B 1 (7 Group A cleanups made; 1 left as is, below).

Judgement calls the action subagent made:

- It left the "number files" wording in the ladder's opening comment and in the table step's opening comment. The number library defines its number files as every core file from the rounding file through the identifier file, which takes in the files the ladder calls, so the wording was already true.
- It worded the corrected sentence about a held date or time as "it takes no stretch, and no number stretch overlaps it", in place of the suggested wording, because a number inside a changed date does sit under that date's stretch, which made the suggestion false too.
- In the source check for the date and time switches, it put the corrected fact in the opening comment and deleted a second comment that repeated it.

No review or check finding was left unmade.

Totals: 1 file, Group A 8, Group B 1, 1 commit, review approved, check clean.

## Cost (step 8)

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 8 min · 10.3M tokens · 95% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  542k    98%     1%
find                first  1     3 min   3.9M    96%     4%
action              first  1     3 min   3.7M    97%     3%
review              first  1     1 min   1.0M    92%     8%
check               first  1     1 min   996k    92%     8%
orchestrator agent  fixes  1     <1 min  168k    97%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     8 min   10.2M   95%     4%
fixes  -     -     <1 min  168k    97%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 226k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  239    4      76k               316k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  239    8 A / 1 B  3.9M  3.7M    1.0M
```

Findings: A 8, B 1
