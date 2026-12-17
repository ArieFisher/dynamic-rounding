# Benchmark 50135406438

- Skill: refactor
- Files: chrome-extension/core/ladder.js
- First runs input: Claude Code, opus, high
- Second runs input: Claude Code, Sonnet, high
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50135406438

## Cost

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Sonnet 5.5 (Anthropic) · high |
| --- | --- | --- |
| Time, average per session | 10 min | 14.1 min |
| Cost at list prices, average per session | $5.36 | $1.47 |

## Benefit

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Sonnet 5.5 (Anthropic) · high |
| --- | --- | --- |
| Sessions that followed the skill | 5 of 5 | 5 of 5 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |
| Group A findings (no decision needed), average per session | 6.8 of 25 (27%) | 2 of 25 (8%) |
| Group A findings (no decision needed), all sessions together | 22 of 25 (88%) | 7 of 25 (28%) |
| Group B findings (decisions for the product manager), average per session | 1.6 of 6 (27%) | 1.4 of 6 (23%) |
| Group B findings (decisions for the product manager), all sessions together | 5 of 6 (83%) | 3 of 6 (50%) |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.
An average cell holds the average count of the group's counted findings that the combination's sessions found, and an all-sessions cell the count that any of its sessions found, each out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong. Below 5 counted findings in a group, a cell shows the count alone.
Every combination found 4 of the 25 counted Group A findings and 2 of the 6 counted Group B findings.
Every table covers every session.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.5 | Anthropic | high | high | 7.57 min | 19 | $4.35 | 7 / 2 | 359,911 | 47,764 | 7,638,267 | none | yes |
| 2 | Claude Code | Opus 5.5 | Anthropic | high | high | 9.07 min | 25 | $5.88 | 8 / 1 | 481,791 | 58,873 | 10,280,518 | none | yes |
| 3 | Claude Code | Opus 5.5 | Anthropic | high | high | 13.32 min | 19 | $6.70 | 12 / 3 | 456,182 | 77,773 | 13,866,528 | none | yes |
| 4 | Claude Code | Opus 5.5 | Anthropic | high | high | 8.03 min | 14 | $4.45 | 6 / 0 | 377,138 | 41,455 | 8,419,155 | none | yes |
| 5 | Claude Code | Opus 5.5 | Anthropic | high | high | 11.94 min | 31 | $5.43 | 7 / 2 | 400,479 | 61,717 | 10,519,345 | none | yes |
| 6 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 15.41 min | 29 | $1.63 | 3 / 2 | 334,436 | 34,033 | 4,235,898 | none | yes |
| 7 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 12.64 min | 17 | $1.31 | 2 / 2 | 294,086 | 20,628 | 3,324,159 | none | yes |
| 8 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 15.03 min | 18 | $1.27 | 2 / 2 | 292,316 | 21,500 | 3,057,245 | none | yes |
| 9 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 12.36 min | 19 | $1.70 | 3 / 1 | 394,224 | 26,739 | 3,298,695 | none | yes |
| 10 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 14.9 min | 15 | $1.43 | 3 / 1 | 324,090 | 25,808 | 3,326,971 | none | yes |

## Findings by session

| Session | Group A findings | Group B findings | Pool matches the reported counts |
| --- | --- | --- | --- |
| 1 | 6 of 25 | 2 of 6 | yes |
| 2 | 7 of 25 | 1 of 6 | yes |
| 3 | 11 of 25 | 3 of 6 | yes |
| 4 | 5 of 25 | 0 of 6 | yes |
| 5 | 5 of 25 | 2 of 6 | yes |
| 6 | 2 of 25 | 2 of 6 | yes |
| 7 | 1 of 25 | 1 of 6 | no: A 1 in the pool, 2 reported |
| 8 | 2 of 25 | 2 of 6 | yes |
| 9 | 2 of 25 | 1 of 6 | no: A 2 in the pool, 3 reported |
| 10 | 3 of 25 | 1 of 6 | yes |

## Pool

The pool holds 33 distinct findings from the 10 of 10 sessions whose findings the comparison read: 25 Group A and 6 Group B counted, 2 wrong, and 0 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | ladder.js header lines 18-19: calls the bare names' source 'the core folder's number files'; sessions call it false and reword it | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A), 6 (A), 7 (A) | no: wrong, The number files are defined as rounding.js through identifiers.js, which covers settings.js and dates.js, and the check showed the replacement wording false. |
| 2 | ladder.js maskedRanges and isMasked comments: retired 'identifier scan' should read 'identifier reader' | A | 1 (A), 3 (A), 8 (A), 9 (A) | yes |
| 3 | source-checks-tests.js dateTimeSwitches comments: falsely say content.js calls classifyCell directly; name classifyTableCell | A | 1 (A), 2 (A), 3 (A), 5 (A) | yes |
| 4 | ladder.js dateTimeStretches comment: 'its time is held' is false when the times switch is off; say the time takes no stretch | A | 2 (A), 3 (A), 6 (A), 10 (A) | yes |
| 5 | ladder.js header lines 5-6: the list of classifyTableCell's uses is incomplete and drifts; replace it with a general statement | A | 2 (A), 3 (A), 5 (A) | yes |
| 6 | ladder.js classifyCell comment: 'readers after it never read its characters' is false, since number readers read whole text; reword | A | 2 (A), 3 (A), 4 (A) | yes |
| 7 | ladder.js isMasked comment: takes more words than its content needs; cut it and keep the rule and the exception | A | 1 (A), 10 (A) | yes |
| 8 | ladder.js readNumberCell: copies numStr and index from pureNumberSpan field by field; spread the result instead | A | 1 (A), 3 (A) | yes |
| 9 | ladder-tests.js bracketed-number tests: four one-case IIFEs share one function and setup; merge them into one case table | A | 2 (A), 4 (A) | yes |
| 10 | ladder-tests.js superscript comment: '5 %1' is read as two numbers, not as one number; correct the comment | A | 3 (A), 4 (A) | yes |
| 11 | ladder.js isHeld: 'held' means a range overlap in code but any unchanged value in comments; rename the field to settle it | A | 5 (A), 7 (B) | yes |
| 12 | ladder.js isWholeCellQuoted: replace the three-part quote test with one equivalent regular expression | A | 8 (A), 9 (A) | yes |
| 13 | ladder.js isWholeCellQuoted: the '\|\| []' after match never changes the result after startsWith; drop it | A | 1 (A) | yes |
| 14 | ladder.js classifyCell: three early returns of empty stretches merge into one condition joined by \|\| | A | 1 (A) | yes |
| 15 | ladder.js header: 'its row and column' should name the vocabulary term 'grid column' | A | 2 (A) | yes |
| 16 | ladder-tests.js classifyCell_unknownExclusionFailsClosed comment: nine lines for two facts; cut the words and keep both facts | A | 2 (A) | yes |
| 17 | ladder.js isWholeCellQuoted: rename to isQuotedCell to match the vocabulary term 'quoted cell' | A | 3 (A) | yes |
| 18 | ladder-tests.js scientific-notation test names: say 'gives' where other ladder tests say 'holds'; write 'holds' | A | 3 (A) | yes |
| 19 | ladder.js classifyCell comment: the column post-pass description omits that it removes date stretches; add the removal | A | 3 (A) | yes |
| 20 | classify.js and markdown-adapter.js: both derive digitsSpanPieces with the same expression; add a shared core function | A | 3 (A) | yes |
| 21 | ladder.js dateTimeStretches comment: 'held clock time with AM/PM still counts' is false for an impossible time; narrow it | A | 4 (A) | yes |
| 22 | ladder-tests.js bracketOpts: its first-row and first-column settings never change a row-1, column-1 result; use DR_DEFAULTS | A | 4 (A) | yes |
| 23 | ladder-tests.js lines 61-62: comment calls the files numberTextCode joins 'the number library files'; reword to core files | A | 5 (A) | no: wrong, The session's action subagent found the wording already accurate under the number library's own definition of the number files. |
| 24 | ladder.js classifyCell comment: 'holds the rules that hold' mixes two senses of hold; write 'contains' | A | 5 (A) | yes |
| 25 | ladder-tests.js classifyCell_markup: nine eq calls check one behavior; merge them into one case table | A | 5 (A) | yes |
| 26 | ladder-tests.js firstRow, firstColumn, percent, currency, quoted groups: two-case eq pairs; move each into a case table | A | 6 (A) | yes |
| 27 | ladder.js readNumberCell and classifyCell: extractNumbersInText is called in three branches; route them through one readNumberCell call | A | 10 (A) | yes |
| 28 | ladder.js 'held' term: no vocabulary row; decide whether to add a 'held value' row or rename to masked range | B | 6 (B), 7 (B), 8 (B), 9 (B), 10 (B) | yes |
| 29 | ladder.js lines 52 and 79: findDates returns null for no date, so callers add '\|\| []'; return an empty list instead | B | 1 (B), 3 (B), 5 (B), 6 (B) | yes |
| 30 | ladder.js classifyCell: the identifier reader runs two or three times per cell; decide whether to share one scan | B | 2 (B), 5 (B), 8 (B) | yes |
| 31 | ladder.js classifyCell: quoted text inside a cell holds its numbers but not its dates or times; decide whether quotes hold all kinds | B | 1 (B) | yes |
| 32 | ladder.js classifyCell: getExclusionReason's reason string has no product reader; decide whether to make it return a boolean | B | 3 (B) | yes |
| 33 | ladder.js classifyCell: hasSuperscript is a separate input; decide whether to derive it from superscriptRanges, which changes some cells | B | 3 (B) | yes |
