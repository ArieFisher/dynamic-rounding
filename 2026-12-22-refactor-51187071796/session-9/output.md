## Findings

- chrome-extension/core/ladder.js:11-12: the header says the range expression is "parsed once per table", but `parseRangeExpr` runs once per simplification pass inside `simplifyTableCells` (content.js:863), which the first simplification and every re-apply pass call (content.js:622, 1012, 1041); say "parsed once per pass". [A]
- chrome-extension/core/ladder.js:120: `maskedRanges` says `classifyCell` holds every number that overlaps an entry, but an identifier masked range is tested only up to the match's first "E" (ladder.js:173-177), so a whole-cell scientific-notation match such as "1.2E+05" overlaps the leading-zero identifier "05" and still returns a stretch; rewrite to say `classifyCell` drops every number that `isMasked` finds. [A]
- chrome-extension/core/ladder.js:140: "a suffix" is the retired synonym for "magnitude suffix" (docs/vocabulary.md). [A]
- chrome-extension/core/ladder.js:138: "gives one match over its digits alone" is false for a negative unit number such as "-1,234 USD" (`matchUnitNumber` returns numStr "-1,234" from the `-?` in `UNIT_NUMBER_RE`, numbers-in-text.js:90,115) and for a scientific-notation pure cell such as "1.2E+05" (`pureNumberSpan` returns "1.2E+05", numbers-in-text.js:254-258); say "gives one match for the number". [A]
- chrome-extension/core/ladder.js:215: the comment says the identifier and date readers read the text with each superscript span blanked, but code blanks only non-ordinal superscripts (ladder.js:219-220); say "each non-ordinal superscript span". [A]
- chrome-extension/tests/ladder-tests.js:348,423-425: the heading and comment say a scientific-notation exponent is an identifier among words and in a superscript cell, and that a leading-zero run is an identifier wherever no letter or digit touches it; the code masks only a leading-zero exponent (ladder.js:167-177), so "about 1.2E+12 units" yields a stretch over "12", and it drops a leading-zero run inside a larger number or beside a number mark (identifiers.js:223, 292). Correct both statements to the leading-zero exponent and the actual boundary rule. [A]

## Steps not followed

None.

## Run details

- Agent: opencode (general subagent type for find and review)
- LLM: DeepSeek V4.1 Flash 1214 (provider deepinfra, model deepseek-ai/DeepSeek-V4.1-Flash-1214)
- Start: 2026-12-22T22:33:07Z
- Branch: refactor/asx-20261222
- Mode: full

## Commits

- f7c2d818 — refactor: align chrome-extension/core/ladder.js comments with the code

## Reviews

- Review round 1 (review chrome-extension/core/ladder.js): APPROVE; no findings.

## Test suites

- `node chrome-extension/tests.js`: Passed: 6719, Failed: 0
- `node js/tests.js`: 916 passed, 0 failed
- `node claude-code-plugin/tests.js`: Passed: 140, Failed: 0

## Issue drafts

None.

## Report

chrome-extension/core/ladder.js: 6 Group A findings, 0 Group B findings, 6 cleanups made. Judgement call: the script flagged "range", "base", "code", and "ordinal suffix"; the find subagent judged each not a finding, because each is either a vocabulary term ("range expression", "markup range", "masked range", "currency code", "ordinal suffix") or another sense ("base and exponent digits"). The flagged "entry" at line 120 was removed by the maskedRanges rewrite.

Totals: 1 file, 6 Group A findings, 0 Group B findings, 6 cleanups made.

## Remaining files

None.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 41 min · 7.3M tokens · 92% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     2 min   430k    91%     0%
find                first  1     30 min  6.2M    93%     0%
review              first  1     9 min   668k    89%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     41 min  7.3M    92%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 111k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    7      40k               319k

Find and review, by file
File                             Lines  Findings   Find  Review
chrome-extension/core/ladder.js  240    6 A / 0 B  6.2M  668k
```

Findings: A 6, B 0
