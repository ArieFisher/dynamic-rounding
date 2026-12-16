# Refactor pass: chrome-extension/core/ladder.js (mode full)

## Findings

- ladder.js:18, header comment: "The bare names the ladder calls come from the core folder's number files" is false in part: isInRanges comes from core/settings.js, findDates, findClockTimes, findISODateTimes, isOrdinalSuffix, and getEraYearMaskedRanges from core/dates.js, and getAddressRanges, matchIdentifierShape, getIdentifierMaskedRanges from core/identifiers.js; write "the core folder's other files, loaded ahead of this file". [A]
- ladder.js:120, maskedRanges comment: "classifyCell holds every number that overlaps an entry" uses "entry", a retired synonym (classified cell) in docs/vocabulary.md, for an item of the list; write "overlaps one of them" (or "a masked range"). [A]
- ladder.js:174-179, isMasked: wraps each range in a one-item array to call overlapsMaskedRange once per range; compare each range directly, e.g. masked.some((range) => match.index < range.end && (range.isIdentifier ? digitsEnd : end) > range.start), or call overlapsMaskedRange once for the identifier ranges with digitsEnd and once for the rest with end. Same result. [A]
- ladder.js:10-13, header comment: "classifyCell takes the cell's classified text, its row and column, the range expression, parsed once per table, and the simplification options" restates the destructuring at lines 206-208; keep only what the code cannot show (the range expression is parsed once per table, and where the four source-derived values come from). [A]
- ladder.js:5-8, header comment: the caller list "for the rounding pass, the lens preview, and the data test" is incomplete (the one simplification pass that calls classifyTableCell also serves the lens metrics, the lens choice, and the capture) and goes stale as callers change; write "for each page cell, in the one simplification pass and the data test". [A]

## Steps not followed

- Section 3 and section 4 say to give the review and check subagents their section, the mode, the branch, and the commit "and nothing else". I also gave them the repository's test suite commands and a one-line meaning of each finding kind, so they could run the suites and sort findings without opening the skill file.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`), at the session's effort; every subagent ran on the same LLM and effort.
- Branch: `refactor/asx-20261216`, from main at `ea52676`, not pushed.
- Start time: 2026-12-16T17:01:49Z.

## Commits

- `1ed50d5` refactor: tighten the classification ladder in chrome-extension/core/ladder.js
- `0ff21d8` refactor: restore "number files" in the ladder header comment

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

- Group B: none.
- Counts: Group A 5, Group B 0.
- Judgement calls the action subagent wrote:
  - For the check on whether a number overlaps a masked range, it kept the shared overlap function and called it twice, once for identifier ranges and once for the rest, rather than writing the overlap test inline, so the overlap rule stays in one function.
  - Other files say "the core folder's number files" in their own sense. It left those alone. (The check later showed the ladder's own sentence should keep that wording too; that edit was reverted.)
- Group B findings from the review or the check: none.

Totals: 1 file, Group A 5, Group B 0. One of the five Group A cleanups (the header's "number files" wording) was reverted after the check found the new wording false; four remain.

## Reviews

### Review of `1ed50d5` (review subagent, one round)

Verdict: APPROVE. No findings.

- The masked-range rewrite keeps behavior: identifier ranges still test up to the exponent's start, other ranges up to the number's end.
- The edited comments match the code: the lens preview does not call the per-cell read separately; the one simplification pass and the data test do.
- All four "needs no decision" conditions hold.
- Suites: extension 6250 passed, JavaScript 907 passed, doc examples 90 passed, plugin 112 passed, Sheets build check clean.

### Check (check subagent, whole branch)

One finding:

- `chrome-extension/core/ladder.js` header comment, last sentence, and its two generated copies. Kind: defect in the branch's own changes. "The core folder's other files, loaded ahead of this file" is false: `core/table.js` loads after the ladder. "The core folder's number files" is a defined group (rounding.js through identifiers.js, which includes settings.js), and every name the ladder calls comes from it, so the original text was accurate.
- Action: verified against the Sheets build's file list; reverted the sentence to its text on main, rebuilt, and committed `0ff21d8`.

## Tests

Run after the fix in `0ff21d8`:

- `node chrome-extension/tests.js`: 6250 passed, 0 failed
- `node js/tests.js`: 907 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: no difference

## Issue drafts

None. No review or check returned a defect on main.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 4 min · 3.8M tokens · 92% cached · 8% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  377k    98%     2%
find                first  1     1 min   1.1M    91%     8%
action              first  1     1 min   893k    92%     8%
review              first  1     1 min   489k    86%     13%
check               first  1     1 min   544k    88%     11%
orchestrator agent  fixes  1     <1 min  413k    98%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     4 min   3.4M    91%     9%
fixes  -     -     <1 min  413k    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 73k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  239    4      73k               304k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  239    5 A / 0 B  1.1M  893k    489k
```

Push and pull request (step 7): skipped under the benchmark rules.

Findings: A 5, B 0
