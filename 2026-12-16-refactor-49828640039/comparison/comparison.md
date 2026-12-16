## Cost

|  | Claude Code · Opus 5.5 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Time | 14.6 min | 20.5 min |
| Cost at list prices | $6.04 | $0.09 |

## Benefit

|  | Claude Code · Opus 5.5 (Anthropic) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high |
| --- | --- | --- |
| Group A findings (no decision needed) | 9.4 of 50 (19%) | 8.4 of 50 (17%) |
| Group B findings (decisions for the product manager) | 0.2 of 1 (20%) | 0 of 1 (0%) |

Each cell holds the average count of the group's counted findings that the combination's sessions found, out of the group's counted findings in the pool. A counted finding is neither cosmetic nor wrong.
Every table covers every session. A session that did not follow the skill stays in, marked in the findings by session table.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.5 | Anthropic | high | high | 14.62 min | 30 | $6.19 | 10 / 0 | 434,882 | 70,131 | 12,535,869 |
| 2 | Claude Code | Opus 5.5 | Anthropic | high | high | 14.95 min | 27 | $6.65 | 8 / 0 | 470,262 | 76,418 | 13,368,249 |
| 3 | Claude Code | Opus 5.5 | Anthropic | high | high | 12.32 min | 25 | $4.97 | 9 / 0 | 384,962 | 56,681 | 9,201,480 |
| 4 | Claude Code | Opus 5.5 | Anthropic | high | high | 15.08 min | 28 | $5.82 | 14 / 1 | 432,272 | 69,418 | 10,835,657 |
| 5 | Claude Code | Opus 5.5 | Anthropic | high | high | 16.13 min | 23 | $6.58 | 10 / 1 | 514,495 | 74,189 | 11,365,106 |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 18.88 min | 27 | $0.09 | 7 / 0 | 348,763 | 17,900 | 7,467,008 |
| 7 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 25.56 min | 21 | $0.11 | 11 / 0 | 393,394 | 30,549 | 11,932,416 |
| 8 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 19.1 min | 17 | $0.10 | 8 / 0 | 393,371 | 25,812 | 9,573,632 |
| 9 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 17.11 min | 15 | $0.08 | 7 / 0 | 355,543 | 15,890 | 6,194,304 |
| 10 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | 21.71 min | 24 | $0.10 | 7 / 0 | 351,250 | 25,561 | 8,397,312 |

## Findings by session

| Session | Group A findings | Group B findings | Followed the skill |
| --- | --- | --- | --- |
| 1 | 9 of 50 | 0 of 1 | yes |
| 2 | 8 of 50 | 0 of 1 | yes |
| 3 | 8 of 50 | 0 of 1 | yes |
| 4 | 12 of 50 | 1 of 1 | yes |
| 5 | 10 of 50 | 0 of 1 | yes |
| 6 | 7 of 50 | 0 of 1 | yes |
| 7 | 12 of 50 | 0 of 1 | yes |
| 8 | 8 of 50 | 0 of 1 | yes |
| 9 | 8 of 50 | 0 of 1 | yes |
| 10 | 7 of 50 | 0 of 1 | yes |

## Pool

The pool holds 53 distinct findings from the 10 of 10 sessions whose findings the comparison read: 50 Group A and 1 Group B counted, 0 wrong, and 2 cosmetic.

| # | Finding | Group | Found by (the group each session called it) | Counted |
| --- | --- | --- | --- | --- |
| 1 | isMasked: wraps each range in a one-element list to call overlapsMaskedRange; test the range directly or split lists | A | 4 (A), 5 (A), 6 (A), 8 (A), 9 (A), 10 (A) | yes |
| 2 | ladder.js header: the list of extension passes calling classifyCell is incomplete and drifts; drop or generalize it | A | 1 (A), 2 (A), 3 (A), 4 (A), 5 (A) | yes |
| 3 | ladder.js maskedRanges comment: 'overlaps an entry' uses a retired synonym; name the masked range | A | 1 (A), 4 (A), 6 (A), 9 (A) | yes |
| 4 | readDatesAndTimesHoldingRanges comment: bare year read 'only when text holds nothing else' is loose; match the multi-line bare year rule | A | 6 (A), 7 (A), 9 (A), 10 (A) | yes |
| 5 | ladder.js header: 'core folder's number files' is inexact; bare names also come from settings.js and dates.js | A | 1 (A), 3 (A), 4 (A) | yes |
| 6 | source-checks-tests.js dateTimeSwitches comments: claim content.js calls classifyCell; it calls classifyTableCell; correct both | A | 2 (A), 4 (A), 5 (A) | yes |
| 7 | ladder-tests.js: classifyCell_* group names and classifyCell: test prefixes name the function, not the behavior; rename | A | 2 (A), 3 (A), 7 (A) | yes |
| 8 | ladder.js held range, heldRanges, isHeld: 'held' sense undefined in vocabulary, near retired 'held cell'; rename to stays-as-written terms | A | 3 (A), 4 (A), 5 (B) | yes |
| 9 | dateTimeStretches comment: separator rule says 'time is held' but also covers times switch off; say the time stays as written | A | 3 (A), 4 (A), 7 (A) | yes |
| 10 | isMasked comment: longer than needed, restating the name, code, and cases; keep only the exponent reason | A | 3 (A), 4 (A), 5 (A) | no: cosmetic |
| 11 | classifyCell doc: stretch start and end 'in text'; use the vocabulary term 'classified text' | A | 6 (A), 8 (A), 9 (A) | yes |
| 12 | ladder.js comments and textWithoutSuperscripts: say all superscripts are blanked, but only non-ordinal ones are; say non-ordinal | A | 7 (A), 8 (A), 9 (A) | yes |
| 13 | classifyCell doc: 'readers after it never read its characters' is false for number readers; reword to 'no later value takes them' | A | 1 (A), 2 (A) | yes |
| 14 | ladder-tests.js: whole-cell rule tests (range, first row, first column, quoted) in separate blocks; merge into one case table | A | 1 (A), 4 (A) | yes |
| 15 | ladder-tests.js classifyCell_unknownExclusionFailsClosed: comment longer than needed; shorten to the isolation reason | A | 1 (A), 4 (A) | no: cosmetic |
| 16 | classifyCell: findIdentifiers scans the same text two or three times per cell; use one scan for addresses, masks, and whole-cell shape | A | 2 (A), 5 (A) | yes |
| 17 | ladder-tests.js bracketed section: four one-assertion functions of one behavior; merge into one case table | A | 2 (A), 4 (A) | yes |
| 18 | ladder-tests.js bracketOpts: first-row and first-column overrides never change a result at row 1, column 1; drop them | A | 2 (A), 5 (A) | yes |
| 19 | ladder.js comments: 'identifier scan' varies the vocabulary term 'identifier reader' | A | 3 (A), 8 (A) | yes |
| 20 | getExclusionReason: no code reads the reason string; return a boolean and remove the isolated fail-closed test | A | 4 (A), 5 (A) | yes |
| 21 | vocabulary.md masked range row: says dates and times are read with each superscript blanked; say each non-ordinal superscript | A | 7 (A), 9 (A) | yes |
| 22 | vocabulary.md masked range row: says the ladder finds markup ranges, but the caller supplies them; correct the sentence | A | 7 (A), 10 (A) | yes |
| 23 | vocabulary.md masked range row: omits that an identifier range spares a whole-cell scientific-notation exponent; state the exception | A | 8 (A), 10 (A) | yes |
| 24 | ladder.js header: input description belongs in classifyCell's doc comment; move it so one comment holds the contract | A | 1 (A) | yes |
| 25 | classifyCell: three early returns for range, exclusion, and quoted cell can be one condition | A | 1 (A) | yes |
| 26 | readNumberCell: takes both text and trimmedText; trim inside and drop the trimmedText parameter | A | 1 (A) | yes |
| 27 | classify.js and markdown-adapter.js: digitsSpanPieces computed by the same expression; share one core helper | A | 1 (A) | yes |
| 28 | ladder-tests.js superscript comment: says '5 %1' reads as one number; it reads two numbers; correct it | A | 2 (A) | yes |
| 29 | readNumberCell: copies pureNumberSpan fields by hand; return a spread of pureNumberSpan with num | A | 3 (A) | yes |
| 30 | ladder.js isWholeCellQuoted: rename to isQuotedCell to match the vocabulary term 'quoted cell' | A | 3 (A) | yes |
| 31 | classifyCell doc: 'hold' used for both contains and keeps as written in one sentence; reword the second sense | A | 4 (A) | yes |
| 32 | readNumberCell: hasSuperscript branch repeats classifyCell's extractNumbersInText fallback; fold it into classifyCell's condition | A | 4 (A) | yes |
| 33 | ladder.js header: '(from the piece layout)' holds only on a page; the plugin derives it from line breaks; drop it | A | 5 (A) | yes |
| 34 | ladder-tests.js dates_aFootnoteMarkerAfterADateLeavesTheDateWhole: name narrower than its case table; rename for the behavior | A | 5 (A) | yes |
| 35 | ladder-tests.js headings 'Stretch positions and order' and 'Currency padding' name a topic; rename for the behavior checked | A | 5 (A) | yes |
| 36 | ladder.js header: 'its row and column' should say grid column, the vocabulary term for the column a rule reads | A | 6 (A) | yes |
| 37 | isWholeCellQuoted comment: 'not a number to round' is inaccurate since a quoted cell can hold a date; state the direct-quote reason | A | 6 (A) | yes |
| 38 | readDatesAndTimesHoldingRanges: copies every value even with no held range; return readDatesAndTimes directly when heldRanges is empty | A | 6 (A) | yes |
| 39 | isWholeCellQuoted comment: repeats the quoted cell meaning from the vocabulary; replace with a pointer | A | 7 (A) | yes |
| 40 | dateTimeStretches comment: 'a held clock time with an AM/PM still counts' is inaccurate; any AM/PM time counts; correct it | A | 7 (A) | yes |
| 41 | ladder.js header: says the caller derives all four source values, but Sheets and the plugin supply fewer; scope the claim | A | 7 (A) | yes |
| 42 | classifyCell address comment: repeats the address rule from the vocabulary and design document; keep a pointer | A | 7 (A) | yes |
| 43 | ladder-tests.js bracketed section comment: repeats the bracketed number definition from the vocabulary; point to the row | A | 7 (A) | yes |
| 44 | vocabulary.md classification ladder row: names the extension alone; the ladder also runs in Sheets and the plugin | A | 7 (A) | yes |
| 45 | maskedRanges comment: says every overlapping number is held, but isMasked exempts a scientific-notation exponent; state the exception | A | 8 (A) | yes |
| 46 | readDatesAndTimesHoldingRanges comment: 'the rules that read the values together still see it' personifies; name dateTimeStretches | A | 8 (A) | yes |
| 47 | classifyCell doc: column post-pass described as settling day and month only; it also removes date stretches under mixed hints | A | 8 (A) | yes |
| 48 | ladder-tests.js unknownExclusionFailsClosed: isolated scope omits core/identifiers.js the ladder calls; include it | A | 9 (A) | yes |
| 49 | vocabulary.md quoted cell row: says the extension leaves it unsimplified; the shared ladder does so on every platform | A | 9 (A) | yes |
| 50 | isMasked comment: says 'masked range' but the list also holds date and time spans; say masked range, date, or time | A | 10 (A) | yes |
| 51 | vocabulary.md bare year row: omits that held values are blanked before the bare-year read; state that rule | A | 10 (A) | yes |
| 52 | ladder-tests.js currency padding: comment says PAD_SUFFIXED_CURRENCY is on and the group names the constant; correct and rename | A | 10 (A) | yes |
| 53 | classifyCell: quoted text inside a cell keeps numbers but its dates and times change; decide whether quotes hold dates too | B | 4 (B) | yes |
