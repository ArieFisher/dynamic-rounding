## Findings

- chrome-extension/core/ladder.js:3-9 (header comment): the list of what each caller calls classifyCell for ("the rounding pass, the lens preview, and the data test") is incomplete (the lens metrics, the capture's metrics pass, and the geometry probe reach it through the same calls) and drifts with every new use; name the three callers (classifyTableCell in lib/dr-table, the Sheets input step, the plugin's text table step) without the per-purpose list [A]
- chrome-extension/core/ladder.js:197-199 (classifyCell doc comment): "the readers after it never read its characters" is false for numbers: extractNumbersInText reads the whole text and isMasked drops each number that overlaps a date or time span; reword to "no later reader takes its characters", as docs/design.md states it ("a number never takes a date's or a time's digits") [A]
- chrome-extension/core/ladder.js:226-232 with core/identifiers.js:304-320 (efficiency): one cell runs findIdentifiers up to three times over the same text: getAddressRanges (address shape alone), getIdentifierMaskedRanges (every shape), and matchIdentifierShape in readNumberCell (every shape, on the trimmed text, only in a cell with no superscript, where textWithoutSuperscripts equals text). Shapes are scanned independently ("Identifiers from different shapes may overlap"), and a fillsOnly entry has inText false, so one findIdentifiers(textWithoutSuperscripts, digitsSpanPieces) call can give the address ranges (name 'address'), the identifier masked ranges (inText), and the whole-cell shape (first fillsCell); keep the exported getAddressRanges, getIdentifierMaskedRanges, and matchIdentifierShape for their other callers, and keep the change only where the suites stay green (fillsOnly reads untrimmed text in place of trimmed text) [A]
- chrome-extension/tests/source-checks-tests.js:494-496 and 505-506 (comments in dateTimeSwitches_keysReachEveryReader): "content.js only calls classifyCell" and "content.js references them only transitively (via opts passed to classifyCell)" are false: content.js calls classifyTableCell, and classifyTableCell in lib/dr-table/classify.js calls classifyCell [A]
- chrome-extension/tests/ladder-tests.js:172-174 (comment in classifyCell_superscript): "flattens to "5 %1", which the number reader reads as one number" is false: toNumber("5 %1") returns null, and in a cell with a superscript the ladder reads the numbers through extractNumbersInText, which finds "5" and "1" as two numbers; the "1" is held by the superscript masked range [A]
- chrome-extension/tests/ladder-tests.js:3-194 (test group names): the groups classifyCell_outOfRange, classifyCell_firstRow, classifyCell_firstColumn, classifyCell_percent, classifyCell_currency, classifyCell_quoted, classifyCell_dates, classifyCell_times, classifyCell_markup, classifyCell_superscript, classifyCell_mixedText, and classifyCell_unitNumbers name the function and an input, not the behavior each checks (AGENTS.md "Code style", Tests); rename each for its behavior, e.g. classifyCell_quoted to aQuotedCellHoldsNoStretch [A]
- chrome-extension/tests/ladder-tests.js:547-572 (bracketed-number section): four functions, bracketedNumberHoldsANegativeNumberStretch, plainNumberKeepsItsSign, bracketedWholeLinkStaysUnchanged, and bracketedQuotedCellStaysUnchanged, each hold one assertion of classifyCell's stretches under bracketOpts, one behavior of one function under one setup; merge them into one case table under the section's group heading [A]
- chrome-extension/tests/ladder-tests.js:542-545 (bracketOpts): the overrides simplifyFirstRow: true and simplifyFirstColumn: true never change a result: every use (here through classifyAt, and detection-tests.js:4086) classifies at row 1, column 1, outside both exclusions; drop the overrides so bracketOpts is DR_DEFAULTS, or use DR_DEFAULTS directly [A]

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as Claude Code's `general-purpose` type, on the session's own LLM and effort, as the skill names.
- Skill: `refactor`, mode `full`, run label `asx`.
- Branch: `refactor/asx-20261216`, from main at `ea7f4fa`, no upstream.
- Start time: 2026-12-16T15:09:16Z.
- Batch: `chrome-extension/core/ladder.js` (1 file; nothing left for a next run).

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

- Group B lines: none.
- Group A 8, Group B 0.
- Judgement calls the action subagent wrote:
  - The ladder now reads addresses from its one identifier scan, so the separate address-only lookup had no caller left. The action subagent removed it, and its entry in the number library's export list, rather than keep it with no reader.
  - The one identifier scan reads the cell's text with its spaces at both ends, where the old whole-cell check read the trimmed text. The patterns already allow spaces around an identifier that fills the cell, so the result is the same; the suites confirm it, and the reviewer compared about 103,000 inputs with zero differences.
  - The bracketed-number tests now use the shipped defaults directly, since the first-row and first-column overrides never applied at the row and column those tests use.
  - The renamed test groups keep their common prefix and describe the behavior each checks, e.g. "a quoted cell holds no stretch".
- Group B findings from a review or the check: none.

Totals: 1 file, Group A 8, Group B 0.

## Commits

- `99ac882e4afab45e5ef67d1dd21f688532efc54f` refactor: tidy chrome-extension/core/ladder.js (action subagent: the 8 Group A cleanups)
- `91ca62d1476898946cd9bee06e11585253c4f9f3` refactor: remove identifier lookups no product code reads (orchestrator agent: the review's round 1 Group A finding)

## Reviews

**Review, round 1 (commit 99ac882): APPROVE.**
- No defect in the branch's own changes, no defect on main; every change is Group A.
- Checked the identifier-scan merge by reading the code and by comparing the old and new Sheets libraries' classification output on about 103,000 inputs (53 handpicked shapes with whitespace, superscript, and switch variants, plus 80,000 random strings): zero differences.
- One finding: `chrome-extension/core/identifiers.js` lines 304 and 310, `matchIdentifierShape` and `getIdentifierMaskedRanges` had no product reader after the merge, only tests. Severity nit; kind Group A (orphan the commit left behind).
- The orchestrator agent confirmed the claim by search and made it in commit 91ca62d: removed both functions and their number-library exports, added two test helpers built on the identifier reader, rebuilt the generated libraries. `docs/sprint-plans/stretch-rules.md` still names one function; it is a historical record, so it stays.

**Review, round 2 (commits 99ac882 and 91ca62d), same reviewer: APPROVE.** No findings. The reviewer confirmed no reader is left outside historical sprint plans, the test helpers match the functions they replace, and the ladder's own masked-range filter stays covered by the classification tests.

**Check (whole branch): No findings.**

## Test suites

Run after each change, final results on 91ca62d (orchestrator agent and reviewer both):
- `node chrome-extension/tests.js`: 6,250 passed, 0 failed
- `node js/tests.js`: 907 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0
- Python suite: not run; no Python file changed.

## Issue drafts

None. No review or the check returned a defect on main.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 14 min · 13.1M tokens · 96% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  518k    98%     1%
find                first  1     4 min   3.8M    96%     4%
action              first  1     4 min   3.8M    96%     3%
review              first  1     3 min   2.3M    95%     4%
check               first  1     1 min   908k    90%     9%
orchestrator agent  fixes  1     1 min   1.1M    98%     2%
review              fixes  1     1 min   665k    98%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     12 min  11.4M   96%     4%
fixes  -     -     2 min   1.7M    98%     2%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 215k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  241    4      72k               303k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  241    8 A / 0 B  3.8M  3.8M    2.3M
```

The cost report was taken before this output file was written, so it leaves out the orchestrator agent's last turns.

## Steps not followed as written

- Step 7 (push the branch and open a pull request with the cost report): skipped under benchmark rule 1. The branch `refactor/asx-20261216` holds both commits locally only.
- Step 9 (remaining files): no remaining files; the input held one file.
- Chat replies (steps 5 and 8): written to this file under benchmark rule 3, since no one reads chat.
- Step 6 (delete the findings files): done, after the findings lines were copied into the Findings section above.

Findings: A 8, B 0
