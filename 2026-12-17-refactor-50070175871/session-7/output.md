## Findings

chrome-extension/core/ladder.js:10 — header restates the core-layer rule from AGENTS.md ("Core logic never reads the page or calls Chrome") and docs/design.md, while AGENTS.md says each rule has one copy and is never restated in another file; remove the duplicate or point to the rule [A]
chrome-extension/core/ladder.js:22-23 — the quoted-cell reason appears in full here and in the docs/vocabulary.md quoted cell row ("The extension leaves it unsimplified, as a direct quote"); keep the reason once beside the code and trim the duplicate from the vocabulary row [A]
chrome-extension/core/ladder.js:29-32 — blankRanges doc comment says "The blanks keep every position in place, so a position in the result is the same position in the text", repeating the same point twice; cut it to the one position-preservation statement [A]
chrome-extension/core/ladder.js:69-71 — comment says "the rules that read the values together still see it", personifying rules under AGENTS.md's no-personification writing rule; use "read it" [A]
chrome-extension/core/ladder.js:136-139 — readNumberCell doc says a one-number cell gives "one match over its digits alone", which is false for a signed unit number: matchUnitNumber returns numStr "-1,234" for "-1,234 USD" because UNIT_NUMBER_RE includes -? (numbers-in-text.js:91); say "one match over its number" or state the exception [A]
chrome-extension/core/ladder.js:165 — isMasked comment opens with "True when the match overlaps a masked range", repeating the function name and code; keep only the identifier/exponent explanation [A]
chrome-extension/core/ladder.js:178 — isMasked wraps each masked range in a one-element array to call overlapsMaskedRange; compare the range endpoints directly with match.index < range.end and the computed end > range.start [A]
chrome-extension/core/ladder.js:200-203 — classifyCell doc says the column post-pass "settles the day and month of an ambiguous date stretch (isAmbiguousDate)"; isAmbiguousDate only tests for an ambiguous date (dates.js:199), the post-pass is resolveAmbiguousDates (table.js:56), and under a mixed or ambiguous hint it removes the cell's date stretches (table.js:69-71); correct the comment and pointer [A]
chrome-extension/lib/dr-table/classify.js:94 and claude-code-plugin/hooks/markdown-adapter.js:207 — both compute digitsSpanPieces as pieces.filter((piece) => /\d/.test(piece)).length > 1 for classifyCell; add one shared helper in the core folder and call it from both callers [A]

## Steps not followed

- Read the input file chrome-extension/core/ladder.js and grepped chrome-extension/tests.js and chrome-extension/tests/*.js before the find subagent ran, contrary to the skill's rule to read no input file before its find subagent runs and to read only the lines a finding names; reason: initial orientation and locating test commands.

## Chat reply

chrome-extension/core/ladder.js — Group A 9, Group B 0

Judgement calls:
- For the quoted cell row in the vocabulary, I kept the rule that the extension leaves the cell unsimplified and removed only the reason, which stays beside the code.
- For the column post-pass note in the classification ladder, I said the pass settles each ambiguous date's day and month, or removes the cell's dates under a mixed or ambiguous format hint, and pointed it to the function that does that.
- For the shared check of whether a cell's digits sit in more than one text piece, I put one helper beside the classification ladder and exported it to the plugin's built library so both callers use it.

Totals: Group A 9, Group B 0.

## Run details

- Agent: OpenCode
- LLM: DeepSeek V4.1 Flash 1214 (provider deepinfra, model deepseek-ai/DeepSeek-V4.1-Flash-1214)
- Branch: refactor/asx-20261217
- Mode: full
- Start time: 2026-12-17T14:01:43Z
- Commit: dab66c3f729c4a9d4c13aea04a70e71d0c613f99 refactor: tidy comments and share digits-span helper in core/ladder.js

## Reviews

- Review subagent (`review chrome-extension/core/ladder.js`): APPROVE. No findings.
- Check subagent (`check`): No findings. The branch's changed comments, test names/headings, and living-document text are consistent with the code and with one another.

## Tests

- Review subagent ran:
  - `node scripts/build-sheets.js --check` — passed
  - `node js/tests.js` — 913 passed
  - `node js/doc-tests.js` — 90 passed
  - `node chrome-extension/tests.js` — 6248 passed
  - `node claude-code-plugin/tests.js` — 112 passed
  - `node scripts/comment-pointers.js --check` — passed
  - `bash scripts/check-vocab.sh --range 9304e90 HEAD` — passed
- Orchestrator reran:
  - `node chrome-extension/tests.js` — 6248 passed, 0 failed
  - `node js/tests.js` — 913 passed, 0 failed
  - `node js/doc-tests.js` — 90 passed, 0 failed
  - `node claude-code-plugin/tests.js` — 112 passed, 0 failed
  - `node scripts/build-sheets.js --check` — passed
  - `node scripts/comment-pointers.js --check` — 58 pointers to 39 comments passed
  - `bash scripts/check-vocab.sh --range 9304e90 HEAD` — passed

## Cost

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 35 min · 12.7M tokens · 96% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  595k    95%     0%
find                first  1     17 min  4.9M    96%     0%
action              first  1     7 min   4.9M    98%     0%
review              first  1     4 min   620k    88%     0%
check               first  1     7 min   1.7M    94%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     35 min  12.7M   96%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 105k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  247    6      60k               365k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  247    9 A / 0 B  4.9M  4.9M    620k
```

## Issue drafts

None.

Findings: A 9, B 0
