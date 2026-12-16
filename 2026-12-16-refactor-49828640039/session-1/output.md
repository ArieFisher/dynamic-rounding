# Refactor pass: chrome-extension/core/ladder.js

## Findings

- chrome-extension/core/ladder.js:5-8: the header lists the passes that reach classifyCell through classifyTableCell ("the rounding pass, the lens preview, and the data test"), but the one simplification pass (simplifyTableCells in content.js) also serves the lens metrics, the lens choice, and the capture, and the geometry probe runs the data test's read; a caller list drifts, so write "the one simplification pass and the data test" or drop the list. [A]
- chrome-extension/core/ladder.js:10-19: the file header describes classifyCell's inputs, while classifyCell's own doc comment (lines 186-204) describes its output; move the input description into classifyCell's doc comment so one comment holds the function's contract. [A]
- chrome-extension/core/ladder.js:18-19: "the core folder's number files" is inexact: the ladder's bare names also come from settings.js (isInRanges) and dates.js (findDates, isOrdinalSuffix); write "the other files of the core folder, loaded ahead of this file". [A]
- chrome-extension/core/ladder.js:119-120: maskedRanges comment "classifyCell holds every number that overlaps an entry": "entry" is a retired synonym (in the classified-cell sense) and reads ambiguously here; write "keeps as written every number that overlaps one of them". [A]
- chrome-extension/core/ladder.js:197-199: classifyCell doc "the readers after it never read its characters" holds for the date and time readers, which read blanked text, but the number readers read every character and drop a number that overlaps a masked range (isMasked); reword to "no later value takes its characters". [A]
- chrome-extension/core/ladder.js:211-213: three early returns of `{ stretches: [] }` for the three whole-cell rules (range expression, exclusion, quoted cell) can be one condition. [A]
- chrome-extension/core/ladder.js:141,209,232: readNumberCell takes both text and trimmedText, and trimmedText is text.trim(); readNumberCell can trim the text itself, and classifyCell keeps the trim for the quoted-cell test alone. [A]
- chrome-extension/lib/dr-table/classify.js:94 and claude-code-plugin/hooks/markdown-adapter.js:207: the ladder input digitsSpanPieces is computed by the same expression in both input adapters (`pieces.filter((piece) => /\d/.test(piece)).length > 1`); one core helper that both adapters call. [A]
- chrome-extension/tests/ladder-tests.js:3-31,73-80: classifyCell_outOfRange, classifyCell_firstRow, classifyCell_firstColumn, and classifyCell_quoted each check one behavior (a whole-cell rule leaves the cell with no stretch, and the same cell outside the rule holds one number stretch) in separate blocks; merge into one case table under one group heading, per the test rule in AGENTS.md. [A]
- chrome-extension/tests/ladder-tests.js:54-63: the comment in classifyCell_unknownExclusionFailsClosed is longer than needed: it restates the test name's "fail closed" and explains same-scope declaration shadowing at length; shorten to the reason the stub lives in an isolated scope. [A]

Judgement calls (from the findings file):

- The file header now says the ladder's bare names come from "the core files loaded ahead of this file", not "the other files of the core folder", because one core file (the table step) loads after the ladder.
- The shared helper for "the cell's digits sit in more than one text piece" sits beside the identifier test that reads that fact, in the identifier file, under the name digitsInSeveralPieces. It joins the number library's package object, which a test requires to list every function of that file, and the plugin library's export line, so the markdown adapter now imports it from the plugin library. The reason that sat beside the page adapter's copy moved to the helper.
- The merged whole-cell rule tests keep their test names. The unknown exclusion test moved up beside them, and a new group heading ("The stretches a cell's numbers, dates, and times take") now opens the blocks that follow, so the new whole-cell heading does not appear to cover them.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Subagents: Claude Code's `general-purpose` type (the agent's general subagent type), on the session's own LLM and effort, no model or effort passed.
- Mode: `full`. Branch: `refactor/asx-20261216`, from `origin/main` at ea7f4fa, no upstream. Start time: 2026-12-16T15:09:25Z.

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

- Group B: none.
- Group A 10, Group B 0.
- Judgement calls, in plain language:
  - The comment at the top of the classification ladder now says the ladder uses helpers from the shared core files that load before it, rather than "the other files of the core folder", because one core file, the table step, loads after the ladder.
  - The page and the plugin each worked out "this cell's digits sit in more than one text piece" with the same line of code. That line now lives once, in the shared identifier code beside the rule that uses it, and both the extension and the plugin call it. The plugin now reaches it through its generated library file.
  - The four tests that check "a cell excluded as a whole holds nothing to round" became one table of cases with their names kept. A new heading separates them from the tests that follow, so the new heading does not appear to cover those tests too.
- No review or check returned a Group B finding.

Totals: 1 file, Group A 10, Group B 0.

## Commits

| Commit | Subject |
| --- | --- |
| de56f98 | refactor: tidy chrome-extension/core/ladder.js |
| 70fa042 | refactor: build the whole-cell rule test cells with classifyAt |
| 2d96f78 | refactor: test the range expression rule apart from the first-column rule |
| ba79cd6 | docs: state that the markdown adapter finds digits across text pieces |

de56f98 (action subagent) touched `chrome-extension/core/ladder.js`, `chrome-extension/core/identifiers.js`, `chrome-extension/lib/dr-number/index.js`, `chrome-extension/lib/dr-table/classify.js`, `chrome-extension/tests/ladder-tests.js`, `claude-code-plugin/hooks/markdown-adapter.js`, `scripts/build-sheets.js`, and the two generated libraries the Sheets build rewrote (`js/round_dynamic.js`, `claude-code-plugin/hooks/library.js`). The other three commits are the orchestrator agent's fixes for review and check findings.

## Reviews (review subagent, one subagent, three rounds)

- **Round 1 on de56f98: APPROVE.** Every change holds up as Group A; no defect in the branch or on main. Suites: build check exit 0, extension 6250/0, js 907/0, doc examples 90/0, plugin 112/0.
  - Finding: `chrome-extension/tests/ladder-tests.js:8`, nit, Group A (reuse). The new local `cell` helper in the whole-cell case table repeats the shared `classifyAt` test helper. → Made in 70fa042.
- **Round 2 on de56f98 and 70fa042: APPROVE.** Suites all pass (same counts).
  - Finding: `chrome-extension/tests/ladder-tests.js:6`, nit, Group A (test coverage). The "outside the range expression" case sat in column 0, which the first-column exclusion already empties, so it would pass without the range check; carried over from main. Move it to column 2. → Made in 2d96f78.
- **Round 3 on de56f98, 70fa042, 2d96f78: APPROVE.** No findings. Suites all pass (same counts).

## Check (check subagent, whole branch)

- Finding: `docs/capability-map.md` lines 60-68, Group A, predates the branch. The map listed "whether the cell's digits sit in more than one text piece" among facts only a page holds, while the markdown adapter also derives it from `<br>` tags. → Made in ba79cd6 (documentation-only edit). Suites rerun afterwards, all pass.

## Test suites (final run on the branch head)

- `node scripts/build-sheets.js --check`: exit 0.
- `node chrome-extension/tests.js`: 6250 passed, 0 failed.
- `node js/tests.js`: 907 passed, 0 failed.
- `node js/doc-tests.js`: 90 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed.
- `scripts/check-vocab.sh --range origin/main HEAD`: passed.
- Python suite: not run (no Python file changed).

## Issue drafts

None. No review or check found a defect on main.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 14 min · 12.5M tokens · 96% cached · 3% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  444k    98%     1%
find                first  1     3 min   2.5M    95%     5%
action              first  1     5 min   5.0M    97%     2%
review              first  1     2 min   1.4M    93%     6%
check               first  1     1 min   1.1M    92%     7%
orchestrator agent  fixes  1     3 min   1.5M    99%     1%
review              fixes  1     1 min   694k    99%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     10 min  10.3M   96%     4%
fixes  -     -     4 min   2.2M    99%     1%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 144k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  242    4      72k               300k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  242    10 A / 0 B  2.5M  5.0M    1.4M
```

## Steps not followed as written

- Step 7 (push the branch and open a pull request): skipped, per the benchmark rule against pushing and opening pull requests. The branch `refactor/asx-20261216` holds the four commits locally.
- Step 9: not needed; the input held one file, within the batch of 10.
- Issue filing for defects on main: none arose, so nothing was drafted.
- Commit attribution: commits carry the author ArieFisher with no agent trailer, as AGENTS.md "Attribution" requires, overriding the tool's default trailer.

Findings: A 10, B 0
