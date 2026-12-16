## Findings

- chrome-extension/core/ladder.js:5-8, header comment: the list of passes classifyTableCell serves ("the rounding pass, the lens preview, and the data test") is incomplete: the one simplification pass in content.js (simplifyTableCells, readDatasetMetrics) also serves the lens metrics, the lens choice, the redraw read, and the capture. Drop the list of passes ("classifyTableCell (lib/dr-table) calls classifyCell for each cell of a page table"), so the comment no longer has to change when a pass is added. [A]
- chrome-extension/core/ladder.js:17-18, header comment: "(from the piece layout)" holds only on a page; the plugin's markdown adapter derives digitsSpanPieces from line breaks (claude-code-plugin/hooks/text-table.js header), and Sheets passes none. Drop the parenthetical, as the markup-ranges parenthetical already names both sources. [A]
- chrome-extension/core/ladder.js:174-179, isMasked: wraps each range in a one-item list to call overlapsMaskedRange once per range. Split the masked ranges once into identifier ranges and the rest and call overlapsMaskedRange twice (identifiers against digitsEnd, the rest against end), or test the overlap inline. [A]
- chrome-extension/core/ladder.js:172-173, isMasked comment: the last sentence ("Every other masked range ... is tested against the whole match") restates the code's non-identifier branch; cut it. [A]
- chrome-extension/core/ladder.js:212 with chrome-extension/core/numbers-in-text.js:118, getExclusionReason: the ladder reads only whether it returns a value, and no other code reads the reason string (its only other readers are the DR_NUMBER entry in lib/dr-number/index.js and the exclusion case table in tests/number-tests.js:305-318). Return a boolean (e.g. isExcluded, with rowIndex before columnIndex and options last, in place of the odd columnIndex, options, rowIndex order). The fail-closed test in tests/ladder-tests.js:53-71 (classifyCell_unknownExclusionFailsClosed) and its ten-line isolation comment then guard nothing and go; update the number-tests case table and the DR_NUMBER entry. [A]
- chrome-extension/core/ladder.js:226 and :128, efficiency: classifyCell scans textWithoutSuperscripts with findIdentifiers twice per cell on every pass: getAddressRanges runs the address shape alone, then getIdentifierMaskedRanges runs every shape, the address shape included (shapes are independent in findIdentifiers, so the address results are equal). One findIdentifiers call can serve both: the address ranges are its address-named results, the identifier masked ranges its inText results. ADDRESS_SHAPES and the shapes parameter of findIdentifiers (core/identifiers.js:271, :309-315) then lose their only reader; update the identifiers.js header (lines 18-20) that names getAddressRanges. [A]
- chrome-extension/tests/ladder-tests.js:542-571 with chrome-extension/tests/detection-tests.js:4086, bracketOpts: DR_DEFAULTS with the first row and the first column on, but every reader classifies a cell at row 1, column 1, where those two flags do nothing; classifyAt with LADDER_OPTS serves, and detection-tests then stops reading a const another test piece defines. [A]
- chrome-extension/tests/ladder-tests.js:517, IIFE name dates_aFootnoteMarkerAfterADateLeavesTheDateWhole: narrower than its case table, which also holds ordinal-suffix rows and a date inside a superscript; rename for the behavior its test names state ("date beside a superscript"), e.g. dates_besideASuperscript. [A]
- chrome-extension/tests/ladder-tests.js:219 and :622, test group headings "Stretch positions and order" and "Currency padding" name a topic, not the behavior they check; e.g. "Each stretch indexes the untrimmed classified text, and the stretches come in text order" (folding the explanatory line under it), and "A currency result that keeps a fraction shows at least two decimals, and a suffixed amount takes padding only under PAD_SUFFIXED_CURRENCY on". [A]
- chrome-extension/tests/source-checks-tests.js:494-496 and :504-506, comments: state that every classification-ladder rule lives in core/ladder.js and that content.js only calls classifyCell; content.js calls classifyTableCell (lib/dr-table/classify.js), and the ladder's rules span the core folder's number files (dates.js, identifiers.js, numbers-in-text.js). Correct both to say the ladder is the one file that reads the two switches. [A]
- chrome-extension/core/ladder.js:61-86, 99-115, 186-204 (isHeld, heldRanges, "held range", "a value held"): the ladder uses "held" for a value it leaves as written, and docs/vocabulary.md has no row for that sense while it retires "held cell" for the intact cell, so the word carries two senses across the repository. Decide whether to add a vocabulary row (e.g. "held value": a date, time, or number the ladder leaves as written, and "held range": a markup range or an address) or rename to a vocabulary term such as "stays as written". [B]

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose subagent type on the session's own LLM and effort, as the skill asks.
- Skill: `refactor`, mode `full`, run label `asx`.
- Batch: `chrome-extension/core/ladder.js` (1 file; nothing left for a next run).
- Branch: `refactor/asx-20261216`, made from the latest `main` with no upstream. Start time 2026-12-16T15:09:09Z.

## Commits

- `d59ac30283ec9bde6fa8abd6a7144c393f4f94d0` refactor: clean up chrome-extension/core/ladder.js (action subagent)
- `02d61f8d91347e67a86f69251551440ec325f89a` refactor: name the currency padding test group for its behavior (orchestrator agent, the review's Group A finding)

## Chat reply (step 5)

### chrome-extension/core/ladder.js

Group B:

- The ladder uses the word "held" for a number, date, or time it leaves as written ("held range", "a value held"). The vocabulary has no row for that sense, and it already retires "held cell" in favor of "intact cell", so one word carries two meanings across the repository. Decision: add a vocabulary row for the ladder's sense (e.g. "held value" and "held range"), or rename the ladder's code and comments to an existing phrase such as "stays as written". Recommendation: rename to "stays as written", since the vocabulary already uses that phrase in many rows and a rename adds no term.

Counts: Group A 10, Group B 1.

Judgement calls the action subagent made:

- The check that skips a number inside a masked range was left as it was. The two ways to change it each had a cost: testing the overlap in place would write the overlap rule a second time, and splitting the masked ranges into two lists would break the vocabulary rule that the ladder builds one list of masked ranges for a cell. (This Group A cleanup was not made.)
- The single scan for addresses and identifiers became one function that returns both lists, instead of the ladder calling the raw identifier reader itself. This keeps the tests of the masked ranges meaningful, and the two older functions it replaces went away.
- The rule for skipping the first row or first column now answers yes or no, with the row before the column. The test that checked an unknown skip reason went away, because no reason value exists any more.
- In the test-file comments on the date and time switches, the second comment restated the checks below it and made a false claim about the page script, so it was removed rather than reworded.
- The new heading for the currency padding tests also names the rule that a whole result shows no decimals, because the test rows check it ($4.80 becomes $5).

No review or check returned a Group B finding.

Totals: 1 file, Group A 10 (9 made, 1 left out by a judgement call), Group B 1.

## Reviews

### Review of chrome-extension/core/ladder.js, round 1 (commit d59ac30)

Verdict: APPROVE. No defect in the branch, no defect on main.

- Nit, Group A, `chrome-extension/tests/ladder-tests.js:594`: the new currency-padding test group heading named the constant `PAD_SUFFIXED_CURRENCY`, which leans toward naming a mechanism; a behavior wording would be "a suffixed amount takes no padding at the shipped value". Made in commit 02d61f8.

The reviewer also confirmed: the single identifier scan gives the same address ranges as the old address-only scan; the exclusion function had one caller that read only whether a reason was set, and nothing outside the repository (Sheets formula, Python) calls it; every caller of a changed name was updated; the removed fail-closed test guarded a value that no longer exists; the bracketed-number tests give the same result with the shared ladder options.

### Review of chrome-extension/core/ladder.js, round 2 (commits d59ac30 and 02d61f8)

Verdict: APPROVE. Findings: none.

### Check (whole branch)

Findings: none. No comment, test name, test group heading, or living document on the branch is false, and no two changed files state one rule differently. The only hit for an old name is a historical record under `docs/research/`, which stays as written.

## Test suites

Run on the branch tip after the last commit:

- `node chrome-extension/tests.js`: 6249 passed, 0 failed
- `node js/tests.js`: 907 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: exit 0, no difference

## Cost (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 15 min · 11.3M tokens · 95% cached · 4% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  516k    98%     2%
find                first  1     4 min   3.5M    95%     4%
action              first  1     5 min   4.0M    97%     3%
review              first  1     1 min   1.0M    91%     8%
check               first  1     1 min   1.3M    93%     6%
orchestrator agent  fixes  1     2 min   569k    99%     1%
review              fixes  1     <1 min  284k    99%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     12 min  10.4M   95%     4%
fixes  -     -     3 min   853k    99%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 215k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  239    4      72k               301k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  239    10 A / 1 B  3.5M  4.0M    1.0M
```

The cost report was taken before the output file was written, so it leaves out the orchestrator agent's last few turns.

## Issue drafts

None. No review or check found a defect on main.

## Steps not followed as written

- Step 7 (push the branch and open a pull request with the cost report under `## Cost`): skipped under benchmark rule 1. The branch `refactor/asx-20261216` holds both commits locally.
- Step 6 (delete the findings files): done after the findings lines were copied into this file, as benchmark rule 5 requires.
- Steps 5, 8, and 9 (chat replies): written to this file under benchmark rule 3 in place of chat. Step 9 has nothing to list, since the input held one file.
- Commit attribution: the session's system reminder asked for a `Co-Authored-By` trailer, but the repository's `AGENTS.md` ("Attribution") forbids agent trailers and the reminder defers to the repository's own instructions, so the commits carry none and are authored as the repository's git user.

Findings: A 10, B 1
