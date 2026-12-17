# Refactor pass: chrome-extension/core/ladder.js

## Findings

File `docs/private/asx-20261217-chrome-extension-core-ladder.js.md`, every findings line as the file held it:

- chrome-extension/core/ladder.js:121 and :169: "the identifier scan" names the step the vocabulary calls the identifier reader (identifiers.js:10 writes "The identifier reader, findIdentifiers"); write "the identifier reader". [A]
- chrome-extension/core/ladder.js:24 (caller :213): `isWholeCellQuoted` names the vocabulary's "quoted cell" in other words; rename to `isQuotedCell` (private to the file, one caller). [A]
- chrome-extension/tests/ladder-tests.js:433, :437, :444, :446: the scientific-notation test names say "gives one (number) stretch", where every other ladder test name says "holds one number stretch"; write "holds" (one word per concept). [A]
- chrome-extension/core/ladder.js:5-7: "classifyTableCell (lib/dr-table) calls classifyCell for the rounding pass, the lens preview, and the data test" lists one use of the one simplification pass beside the pass itself and leaves out the others: content.js:565-580 runs the same pass (simplifyTableCells, content.js:827 calls classifyTableCell) for the lens preview, the lens metrics, the capture, and the lens choice, and detect.js:278 runs it for the data test and the geometry probe. Write "calls classifyCell for every table cell on a page". [A]
- chrome-extension/core/ladder.js:18-19: "The bare names the ladder calls come from the core folder's number files" is false for isInRanges, which comes from core/settings.js (scripts/build-sheets.js:42), and for the date readers in core/dates.js; write "from the core folder's other files". [A]
- chrome-extension/core/ladder.js:95-97: "When an ISO date-time's date changes and its time is held, the date stretch covers the separator" is narrower than the code: lines 104-108 widen the date stretch whenever the time takes no stretch, the times switch off included (ladder-tests.js:118, "... holds one date stretch over the date and the "T" when simplifyTimes is false"). Write "and its time stays as written". [A]
- chrome-extension/core/ladder.js:198-199: "A value held stays as written and takes no stretch, and the readers after it never read its characters" is false for numbers: line 231 (`extractNumbersInText(text)`) and readNumberCell read the whole text, and the filter at line 234 drops each number that overlaps a date or time span. Write "and no later stretch covers its characters". [A]
- chrome-extension/core/ladder.js:200-202: "The column post-pass settles the day and month of an ambiguous date stretch" leaves out its other result: under a mixed or ambiguous format hint it removes every date stretch of the cell (core/table.js:71, `classification.stretches.filter((s) => s.kind !== 'date')`). Write "settles or removes". [A]
- chrome-extension/tests/ladder-tests.js:173-175: the comment says "5 %1" is a text "which the number reader reads as one number"; `toNumber('5 %1')` returns null (a format mark between two digits gives no number), and with hasSuperscript the ladder reads `extractNumbersInText`, which returns "5" and "1" as two matches, the "1" inside the superscript's masked range. Correct the comment to that. [A]
- chrome-extension/tests/source-checks-tests.js:495-497 and :506-507: "(and every other classification-ladder rule) live in core/ladder.js; content.js only calls classifyCell" and "via opts passed to classifyCell" are false: content.js:827 calls classifyTableCell, lib/dr-table/classify.js:95 calls classifyCell, and ladder rules also live in core/numbers-in-text.js, core/dates.js, and core/identifiers.js (e.g. touchesSwitchedOffSign, getExclusionReason). Write that content.js passes the options to classifyTableCell, which calls classifyCell, and drop the "every other rule" clause. [A]
- chrome-extension/core/ladder.js:155-156: `[{ numStr: span.numStr, num, index: span.index }]` rebuilds the `{ numStr, index }` object pureNumberSpan returns; write `[{ ...span, num }]`. [A]
- chrome-extension/lib/dr-table/classify.js:94 and claude-code-plugin/hooks/markdown-adapter.js:207: both input adapters derive classifyCell's digitsSpanPieces input with the same expression, `pieces.filter((piece) => /\d/.test(piece)).length > 1`; one shared function in the core folder (e.g. beside classifyCell in core/ladder.js, added to the plugin library's export line at scripts/build-sheets.js:91, then a rebuild) replaces both. [A]
- chrome-extension/core/ladder.js:52 and :79: `findDates(...) || []` twice, because findDates returns null for a text with no date (core/dates.js:160, :194); returning [] drops both guards, but it changes an exported function's output that number-tests.js:424 and helpers.js:65 read as null. [B]
- chrome-extension/core/ladder.js:212: classifyCell reads getExclusionReason (core/numbers-in-text.js:118) only as true or false, and no product code reads the reason string ('first-row', 'first-column'); only number-tests.js:319 does. A boolean function would also remove ladder-tests.js:53-71, which builds an isolated scope to test a reason no code returns. It changes an exported function's output (DR_NUMBER exports it, lib/dr-number/index.js:43). [B]
- chrome-extension/core/ladder.js:207 and lib/dr-table/classify.js:91: hasSuperscript is an input apart from superscriptRanges; the extension sets it true also for a `<sup>` that holds no range in the classified text. Deriving it in classifyCell as `superscriptRanges.length > 0` removes one input from every caller, but changes the reading of a cell whose `<sup>` holds no rendered text (it would then go through the whole-cell shapes). [B]

Architecture section of the file: "No finding: the file reads no page, calls no Chrome, holds no state, and checks no table kind."

Judgement calls the action subagent wrote in the file:

- The shared function for "do the cell's digits sit in more than one text piece" is named digitsSpanSeveralPieces, not digitsSpanPieces, because the extension's caller and the ladder already use digitsSpanPieces as the name of the value it returns. It sits in the ladder file beside the function that reads the value, and the reason it exists (an identifier is not read across text pieces) moved there from the extension's caller.
- The plugin's markdown adapter now imports that one function from the plugin library; before, it imported nothing. The plugin library already loads in the plugin through the text table step, so no new file loads.
- For the column post-pass, the comment now says it "settles the day and month of an ambiguous date stretch, or removes every date stretch of its cell", rather than the shorter "settles or removes", so the sentence states what each result does.
- The test comment on "5 %1" now says the text holds two numbers, and that the superscript's masked range holds the "1", since that is what the ladder reads (checked by running the readers on the text).
- In the test-file comment about the date and time switches, the second comment's "via opts passed to classifyCell" also became "classifyTableCell", to match the corrected first comment.

## Steps not followed

None.

## Run facts

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose type, with no model or effort passed, so it ran on the session's own LLM and effort.
- Mode: `full`. Run label: `asx`. Start time: 2026-12-17T19:14:05Z.
- Branch: `refactor/asx-20261217`, made from `origin/main` at 9304e90, with no upstream. Not pushed, and no pull request opened (benchmark rule 1).
- Batch: `chrome-extension/core/ladder.js`. No file was left for a next run.

## Commits

- `5648d50` refactor: clean up chrome-extension/core/ladder.js (action subagent; the 12 Group A cleanups, plus the rebuilt `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`)
- `ef0968c` refactor: restore "number files" in the ladder's header comment (orchestrator agent; fixes the check's defect finding)

## Reviews

### Review of 5648d50 (one round): APPROVE

The reviewer found no defect in the branch's own changes and no defect on main, and confirmed that every change is Group A. Findings:

1. Group A, nit, marked as lines that can stay: `chrome-extension/core/ladder.js` header, lines 5 to 6. "calls classifyCell for every table cell on a page" is slightly loose, because the data test stops at the first cell that counts, within the cell budget.
2. Group A, nit, marked as lines that can stay: `digitsSpanSeveralPieces` sits in `core/ladder.js`, but the ladder never calls it; only the two input adapters do. The core folder is the right place for a shared helper.

The reviewer ran: chrome-extension 6,248 passed, 0 failed; js 913 passed, 0 failed; doc examples 90 passed, 0 failed; plugin 112 passed, 0 failed; Sheets build check exit 0; comment pointer check 58 pointers to 39 comments passed; vocabulary check on the commit passed.

No later round ran, because the review left nothing to fix.

### Check of the whole branch (one round)

1. Defect in the branch's own changes (Group A; the lines must change): `chrome-extension/core/ladder.js`, lines 18 to 19. "come from the core folder's other files, loaded ahead of this file" is false, because `core/table.js` is one of the other files and loads after `ladder.js`, both in the manifest and in the Sheets build list. It also disagrees with `core/table.js` line 15, which says "number files". **Made** in `ef0968c`, which restores "number files". I confirmed it by reading the manifest's load order and the definition of "number files" in `lib/dr-number/index.js` line 4: "rounding.js through identifiers.js". That span includes `settings.js` and `dates.js`, so the find subagent's reason for the change was wrong.
2. Group A, marked as lines that can stay: `chrome-extension/core/ladder.js`, lines 5 to 6. "for every table cell on a page" overstates: the extension classifies only the cells a pass reads. The check offered optional wording: "for each table cell the extension reads". **Not made**, because both the reviewer and the check marked it as lines that can stay.

## Test suites (after the check's fix, at ef0968c)

- `node chrome-extension/tests.js`: 6,248 passed, 0 failed
- `node js/tests.js`: 913 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed

## Issue drafts

None. No review or check found a defect on main.

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

Decisions for you (Group B):

- **Date reader returns "nothing" as a blank instead of an empty list.** When a text holds no date, the date reader returns a blank. The ladder has to guard against that blank twice. If the reader returned an empty list, both guards could go. The catch: the date reader is shared, and two test helpers expect the blank. Recommendation: change it, and update those helpers in the same change.
- **The first-row and first-column exclusion returns a reason that no product code reads.** The ladder only asks yes or no. The reason text ("first-row", "first-column") is read by one test alone, and one more test builds a special setup only to check it. Making the function a plain yes or no removes that test scaffolding. The catch: it changes what a shared function returns. Recommendation: change it.
- **"Has a superscript" is a separate input from the list of superscript spans.** Each caller passes both. The ladder could work out the first from the second, which removes one input from every caller. The catch: the extension marks a cell as having a superscript even when the superscript shows no text. That cell is held back from the whole-cell number shapes today, and would not be after the change, so a few cells could change how they read. Recommendation: keep it as it is, unless a real page shows such a cell reading wrongly.

Group A: 12 · Group B: 3

Judgement calls the action subagent made:

- The new shared test for "do the cell's digits sit in more than one text piece" got a name that differs from the value it returns, so the two do not clash. It sits beside the ladder, and the reason it exists moved there with it.
- The plugin's markdown reader now takes that one test from the plugin library, which the plugin already loads. No new file loads.
- The comment on the column post-pass now states both of its results in full: it settles a date's day and month, or removes every date in the cell.
- The test comment on "5 %1" now says the text holds two numbers, with the "1" inside the superscript. Running the readers on the text showed this.
- A second test comment was corrected to match the first: the extension passes the options to its own table-cell step, which then calls the ladder.

Review and check findings left unmade:

- The header comment says the ladder runs "for every table cell on a page". That is slightly loose, because detection stops at the first cell that counts and a pass reads only some cells. Not made: the reviewer and the check both marked the lines as ones that can stay.
- The new shared test sits in the ladder file, but only the two input readers call it. Not made: the reviewer marked the lines as ones that can stay, and the core folder is the shared place for it.

Totals: 1 file · Group A 12 · Group B 3 · 1 commit from the action subagent and 1 fix from the check.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 12 min · 13.8M tokens · 96% cached · 3% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  533k    98%     2%
find                first  1     4 min   5.4M    97%     3%
action              first  1     4 min   4.4M    97%     2%
review              first  1     1 min   1.4M    93%     6%
check               first  1     1 min   1.5M    94%     6%
orchestrator agent  fixes  1     <1 min  420k    98%     2%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     12 min  13.4M   96%     3%
fixes  -     -     <1 min  420k    98%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 224k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  245    4      75k               309k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  245    12 A / 3 B  5.4M  4.4M    1.4M
```

The figures are estimates. The cost report ran before the findings file was deleted. The steps that push the branch and open a pull request did not run (benchmark rule 1).

Findings: A 12, B 3
