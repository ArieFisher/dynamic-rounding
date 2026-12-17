## Findings

chrome-extension/core/ladder.js:95 — dateTimeStretches says an ISO date-time's date stretch covers the separator when its time is held, but the code covers it whenever the time takes no stretch, including when `simplifyTimes` is false (ladder-tests.js:118-121). [A]
chrome-extension/core/ladder.js:121,169 — "identifier scan" is not the vocabulary term; use "identifier reader". [A]
chrome-extension/core/ladder.js:121 — "reads the text without its superscripts" is false for an ordinal-suffix superscript: `textWithoutSuperscripts` blanks only non-ordinal superscripts (lines 220-221). [A]
chrome-extension/core/ladder.js:136 — "gives one match over its digits alone" is false for a negative unit number: `matchUnitNumber`'s `numStr` includes its leading "-" (numbers-in-text.js:91). [A]
chrome-extension/core/ladder.js:198 — "the readers after it never read its characters" is false: the identifier reader scans `textWithoutSuperscripts` and the number reader scans `text` before overlapping matches are filtered (lines 229-234). [A]
chrome-extension/core/ladder.js:201 — the column post-pass does not only settle the day and month of an ambiguous date stretch; under `mixed` or `ambiguous` it removes every date stretch (table.js:69-71). [A]
chrome-extension/tests/ladder-tests.js:165 — the comment says `"20 <sup>15</sup>"` flattens to `"20 1015"`, but that markup flattens to `"20 15"`; the tested input corresponds to `"20 10<sup>15</sup>"`. [A]
docs/vocabulary.md:87 — the bare year row says a bare year fills a whole line apart from whitespace, superscript digits, and footnote markers, but the ladder also reads a year beside a held value after blanking held values (ladder.js:68-71; ladder-tests.js:147-150). [A]
docs/vocabulary.md:103 — the masked range row says the ladder finds markup ranges before any date or time, but the caller derives `markupRanges` and passes them in (ladder.js:14-15,207; design.md:172). [A]
docs/vocabulary.md:71 — the classification ladder row says the extension determines cell by cell, while design.md:53 says one classification ladder reads every text cell in the extension, the plugin, and Sheets. [A]

## Steps not followed

- Read `chrome-extension/core/ladder.js` before its find subagent ran, contrary to the orchestrator rule to read no input file before the find subagent runs.

## Judgement calls

- In the masked range row, I also changed "each superscript blanked" to "each non-ordinal superscript blanked", because the ladder leaves an ordinal suffix in place, as the next sentence already states.

## Run

- Agent: opencode
- LLM: DeepSeek V4.1 Flash 1214 (provider: deepinfra, model ID: deepseek-ai/DeepSeek-V4.1-Flash-1214)
- Mode: full
- Branch: `refactor/asx-20261217`
- Start time: 2026-12-17T14:01:42Z
- Input file: `chrome-extension/core/ladder.js`

## Commits

- `5776b7c4f63512e33eab5569edc66d81bc80f23a` — `refactor: align ladder.js comments and vocabulary with the code`

## Reviews

- Review round 1 (commit `28ed2eeaa278a4486744cd251a3e455139be1915`): **BLOCK**
  - Finding 1 — `docs/vocabulary.md:87` (bare year row, Meaning and Rule columns), severity minor, kind: defect in the branch's own changes. The row said a bare year fills a line apart from dates or times in "an address," and that the date reader reads a bare year after dates and times in "markup ranges and addresses" are blanked. The ladder blanks only the held date/time values, not the rest of an address, so address text remains on the line and no bare year is read beside an address date or time. Example: `https://x.test/2023-01-01 2024` gives a number stretch over `2024` (rounds to `2,000` at shipped defaults), while `2023-01-01 2024` with the first date in a markup range gives a date stretch over `2024`. Fix: drop "or an address" from Meaning and "and addresses" from Rule. Suites passed: `chrome-extension/tests.js` (6248), `js/tests.js` (913), `js/doc-tests.js` (90), `claude-code-plugin/tests.js` (112), `scripts/build-sheets.js --check` (exit 0), `check-vocab.sh` range check.
- Fix: dropped "or an address" from the bare year Meaning and "and addresses" from its Rule, amended the commit to `5776b7c4f63512e33eab5569edc66d81bc80f23a`, reran the suites.
- Review round 2 (commit `5776b7c4f63512e33eab5569edc66d81bc80f23a`): **APPROVE**, no findings. Suites passed: `chrome-extension/tests.js` (6248), `js/tests.js` (913), `js/doc-tests.js` (90), `claude-code-plugin/tests.js` (112), `scripts/build-sheets.js --check` (exit 0), and the vocabulary check.
- Check subagent: no findings.

## Test suites

- `node chrome-extension/tests.js`: Passed 6248, Failed 0
- `node js/tests.js`: 913 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: Passed 112, Failed 0
- `node scripts/build-sheets.js --check`: exit 0
- `bash scripts/check-vocab.sh --range main HEAD`: passed

## Issue drafts

None.

## Chat reply

chrome-extension/core/ladder.js: 10 A, 0 B
Judgement call: In the masked range vocabulary row, the wording now says each non-ordinal superscript is blanked, because the ladder leaves an ordinal suffix in place.
Total: 10 A, 0 B

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 46 min · 19.2M tokens · 95% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   575k    78%     0%
find                first  1     14 min  4.0M    94%     0%
action              first  1     9 min   6.7M    96%     0%
review              first  1     10 min  4.3M    96%     0%
check               first  1     10 min  2.5M    94%     0%
orchestrator agent  fixes  1     1 min   602k    98%     0%
review              fixes  1     <1 min  493k    99%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     44 min  18.1M   95%     0%
fixes  -     -     1 min   1.1M    98%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 86k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  243    7      50k               364k

Find, action, and review, by file
File                             Lines  Findings    Find  Action  Review
chrome-extension/core/ladder.js  243    10 A / 0 B  4.0M  6.7M    4.3M
```

Findings: A 10, B 0
