## Findings

Lines 121 and 169 call the identifier reader an "identifier scan", a term absent from docs/vocabulary.md, which names the step the identifier reader; use the canonical term [A]
Line 121 says the identifier reader reads text without its superscripts and line 215 says the readers read text with each superscript span blanked, but classifyCell blanks only non-ordinal superscript spans and keeps an ordinal suffix (textWithoutSuperscripts is built from nonOrdinalSuperscripts); say non-ordinal superscripts [A]
Lines 136-139 say each whole-cell number gives a match over its digits alone and call a magnitude suffix "a suffix"; a negative unit number or a scientific-notation pure cell includes its sign or exponent in the match, so use "magnitude suffix" and say the match covers the number's own text [A]
Lines 165-173 name only an uppercase "E" as the exponent letter, but isMasked searches /[eE]/ and toNumber reads a lowercase "e" exponent ("1.2e+05") the same way; say "E" or "e" in both sentences [A]
isMasked wraps every masked range in a new one-element array to call overlapsMaskedRange, allocating and calling once per range per number; test the overlap directly with the same comparison instead [A]
isMasked scans every masked range for every number match, which is quadratic for a cell holding thousands of dates (each date yields several number matches, and blankRanges already targets such cells); sort and merge or sweep the ranges in index order to keep the check linear, at the cost of added code [B]

## Steps not followed

- The orchestrator read the input file `chrome-extension/core/ladder.js` before its find subagent ran, contrary to the skill's rule not to read an input file before its find subagent runs.
- The orchestrator ran `node scripts/comment-pointers.js --pairs chrome-extension/core/ladder.js` before the find subagent ran, doing part of the find section's check itself.

## Skill chat reply

`chrome-extension/core/ladder.js`

- isMasked scans every masked range for every number match, which is quadratic for a cell holding thousands of dates (each date yields several number matches, and blankRanges already targets such cells); sort and merge or sweep the ranges in index order to keep the check linear, at the cost of added code [B]

Group A: 5, Group B: 1

Judgement calls: none.

Totals: Group A 5, Group B 1.

### Cost report

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 17 min · 7.4M tokens · 95% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  483k    94%     0%
find                first  1     8 min   3.3M    95%     0%
action              first  1     3 min   1.1M    96%     0%
review              first  1     1 min   308k    89%     0%
check               first  1     4 min   1.5M    94%     0%
orchestrator agent  fixes  1     2 min   658k    96%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     15 min  6.8M    95%     0%
fixes  -     -     2 min   658k    96%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 114k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  243    7      39k               285k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  243    5 A / 1 B  3.3M  1.1M    308k
```

## Agent and LLM

- Agent: opencode
- LLM: DeepSeek V4.1 Flash 1214 (provider deepinfra, model `deepseek-ai/DeepSeek-V4.1-Flash-1214`)
- Subagents: general general-purpose subagents, no model or effort override

## Commits

- `c60acbd10cbad086c1ca32b9156229dcc3f44c8d` — `refactor: clarify ladder comments and inline mask overlap check`
- `40cc1371514c3bca6050585ac579e9421ba60254` — `refactor: align ladder docs and redaction comment`

## Reviews

### Review of commit `c60acbd` (chrome-extension/core/ladder.js)

Verdict: APPROVE

Findings: none.

### Check subagent on branch `refactor/asx-20261217`

Findings (all Group A, all made in commit `40cc137`):

1. `docs/vocabulary.md` "masked range" row said dates and times are read with each superscript blanked, while the ladder blanks only non-ordinal superscripts. Location: `docs/vocabulary.md` "masked range" row. Kind: Group A. Mark: lines can stay.
2. `docs/vocabulary.md` "redacted text" row and `docs/design.md` "A capture holds only what the redaction shape lists" paragraph named only an exponent's "E", while the ladder and redaction code read both "E" and "e". Location: `docs/vocabulary.md` "redacted text" row; `docs/design.md` "A capture holds only what the redaction shape lists". Kind: Group A. Mark: not marked as can stay.
3. `docs/vocabulary.md` "write-back" and "extracted cell" rows and `chrome-extension/README.md` line 51 said "its digits alone change", disagreeing with the write-back replacing the number's own text (including grouping marks and scientific-notation characters). Location: `docs/vocabulary.md` "write-back" and "extracted cell" rows; `chrome-extension/README.md` line 51. Kind: Group A. Mark: not marked as can stay.

No defect in the branch's own changes and no defect on main.

## Test suites run and results

- `node chrome-extension/tests.js` — Passed: 6248, Failed: 0
- `node js/tests.js` — 913 passed, 0 failed
- `node js/doc-tests.js` — Doc examples: 90 passed, 0 failed
- `node claude-code-plugin/tests.js` — Passed: 112, Failed: 0
- `node scripts/comment-pointers.js --check` — 58 pointers to 39 comments passed
- `bash scripts/check-vocab.sh --range main HEAD` — passed
- `node scripts/build-sheets.js --check` — passed (reported by review subagent)

## Issue drafts

None.
Findings: A 5, B 1
