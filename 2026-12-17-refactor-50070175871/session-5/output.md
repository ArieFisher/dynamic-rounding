## Findings
chrome-extension/tests/ladder-tests.js:165 — comment says `"20 <sup>15</sup>"` flattens to `"20 1015"`, but that markup flattens to `"20 15"`; the test text `"20 1015"` with superscript range `{5,7}` comes from `"20 10<sup>15</sup>"`. [A]
chrome-extension/core/ladder.js:178 — `isMasked` wraps each masked range in a one-element array to call `overlapsMaskedRange`, which loops over its list; use a shared single-range overlap check instead of allocating an array per range. [A]
chrome-extension/core/ladder.js:188 — classifyCell doc says each stretch has its start and end "in text"; the vocabulary term is "classified text" (docs/vocabulary.md:109). [A]
docs/vocabulary.md:95,103 — identifier shape and masked range rules say a shape keeps its digits inside an extracted cell and a number overlapping a masked range stays as written, but ladder.js:165-178 tests identifier ranges only up to the first "E", so "1.2E+05" rounds whole although its identifier "05" is a masked range; the rows omit the scientific-notation exception that README.md:86 and ladder-tests.js:431-448 state. [A]
docs/vocabulary.md:103 — masked range rule says the ladder finds markup ranges before any date or time, but ladder.js:207 receives `markupRanges` from the caller (getMarkupRanges in lib/dr-table/classify.js or the plugin markdown adapter) and classifyCell only finds addresses itself (ladder.js:226). [A]
docs/test-pages/test-tables-1.html:1834 — section 7 tester's notes call the `vertical-align: super` row "The last row's footnote", but two date rows follow it; name the row by its label or position. [A]
chrome-extension/README.md:194 — says a grid cell with a superscript rounds its base number, but ladder.js holds a number whose digit run overlaps the superscript digits ("10<sup>12</sup>" holds no stretch, ladder-tests.js:160; test page section 7 calls "Power of ten, held"), so the claim is false for a power of ten or a numeric footnote. [A]

## Steps not followed
- Read the input file `chrome-extension/core/ladder.js` before its find subagent ran; the skill says the orchestrator agent reads no input file before its find subagent runs.

## Chat reply
chrome-extension/core/ladder.js: 7 Group A, 0 Group B.

Judgement calls:
- For the test page notes, named the styled-superscript row by its label, "Footnote raised by style, after a space", rather than by position, because two date rows follow it.
- In the vocabulary, stated the scientific-notation exception in both the identifier shape row and the masked range row, so neither rule reads as covering it.
- In the extension README, described the superscript rule by whether a number's digits join the superscript's digits, so a power of ten and a numeric footnote stay as written.

Totals: 7 Group A, 0 Group B.

## Cost
```
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 46 min · 14.9M tokens · 95% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   819k    96%     0%
find                first  1     23 min  6.9M    96%     0%
action              first  1     7 min   3.3M    97%     0%
review              first  1     11 min  2.9M    94%     0%
check               first  1     5 min   1.0M    91%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     46 min  14.9M   95%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 161k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    9      55k               531k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  240    7 A / 0 B  6.9M  3.3M    2.9M
```

## Session details
- Agent: opencode
- LLM: DeepSeek V4.1 Flash 1214 (provider: deepinfra; model ID: deepseek-ai/DeepSeek-V4.1-Flash-1214)
- Commit: b02b7093d522dc183a264488f3344fe25de8a7a5 — refactor: clean up chrome-extension/core/ladder.js
- Review subagent: APPROVE — no findings.
- Check subagent: no findings.
- Test suites:
  - `node chrome-extension/tests.js` — 6248 passed, 0 failed
  - `node js/tests.js` — 913 passed, 0 failed
  - `node js/doc-tests.js` — 90 passed, 0 failed
  - `node claude-code-plugin/tests.js` — 112 passed, 0 failed
  - `node scripts/build-sheets.js --check` — exit 0, clean
  - `bash scripts/check-vocab.sh --range origin/main HEAD` — passed
  - `node scripts/comment-pointers.js --check` — 58 pointers to 39 comments passed
  - `node scripts/check-test-page.js 7` — not run: Playwright is not installed (review attempted)
- Issue drafts: None.

Findings: A 7, B 0
