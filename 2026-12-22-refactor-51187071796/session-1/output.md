## Findings

- ladder.js:10-19, header: "the caller derives them ... (from the piece layout)" is true on a page alone. The markdown adapter derives the digits-in-several-pieces fact from its line breaks (markdown-adapter.js:216, `presented.split('\n').filter(...)`), and the Sheets input step derives none of the four (entry.js:104 passes `text`, `rowIndex`, `columnIndex`, and `ranges` alone). The row and column count from 0 (`rowIndex === 0` in getExclusionReason), which "literal row number" alone does not say. [A]
- ladder.js:24-27 and 208: `isWholeCellQuoted` takes trimmed text, tests two edges, and counts the quotes, where one anchored pattern tests the same thing; the vocabulary's term is "quoted cell". Checked: 400,000 random texts gave no difference. [A]
- ladder.js:22-23, comment on the quoted cell: "not a number to round" adds nothing, and a quoted cell can hold words ("12 apples" in the vocabulary row). [A]
- ladder.js:30-31, comment on `blankRanges`: "keep every position in place, so a position in the result is the same position in the text" says one thing twice. [A]
- ladder.js:68-71, comment on the second date read: "findDates reads a bare year only when the text holds nothing else" is false. `findBareYears` reads one bare year per line and skips footnote markers (dates.js:185-198). "beside a held date" is too narrow: a year beside a held time reads the same way (`heldValues` holds both, line 78). [A]
- ladder.js:93-94, comment on `dateTimeStretches`: "A held clock time with an AM/PM still counts for that last rule" is false for an impossible time and a time that continues a number, which the sentence before it calls held: neither carries `meridiem` (dates.js:255 and 269), so `times.some((t) => t.meridiem)` skips it. Only a time in a markup range or an address counts. [A]
- ladder.js:118-122, comment on `maskedRanges`: "an entry" is a retired word for a list item; the last sentence names the identifier reader alone, though the month-day read takes the same text (line 132), and it repeats the comment in `classifyCell`. [A]
- ladder.js:138-141, comment on `readNumberCell`: "one match over its digits alone" is false for a unit number with a minus sign: "-4.91tn" gives "-4.91" (UNIT_NUMBER_RE holds `-?` in its num group). "a suffix" stands for "a magnitude suffix". [A]
- ladder.js:144-147, comment on the superscript check: "not the text the page shows" contradicts the vocabulary, where the classified text is the rendered text; what differs is the number. [A]
- ladder.js:153: `text.trim()` never changes the result, because the patterns around an identifier that fills its cell already take whitespace (PURE_LEAD_PATTERN and PURE_TRAIL_PATTERN hold `\s`). Checked: 800,000 random calls gave no difference. [A]
- ladder.js:164-172, comment on `isMasked`: the superscript example is false: a match holds an "E" only through `toNumber`, which a cell with a superscript never reaches (line 148). The comment also takes more words than its content needs. [A]
- ladder.js:196-202, comment on `classifyCell`: "the readers after it never read its characters" is false: `extractNumbersInText(text)` reads the whole text (line 230), and `isMasked` drops the matches. "Every number, date, and time in a cell is its own stretch" contradicts the next sentence. "the filters below hold a number" leaves out the identifier check in `readNumberCell`. The post-pass sentence leaves out that the post-pass also removes a date stretch (table.js:76). [A]
- ladder.js:214-218, comment on the blanked text: "the date reader read the text with each superscript span blanked" is false for the era-year read, part of the date reader, which takes `text` (line 131). [A]
- ladder.js:221-224, comment on addresses: takes more words than its content needs. [A]
- tests/source-checks-tests.js:497-499 and 506-508: "content.js only calls classifyCell" is false: content.js calls `classifyTableCell` (content.js:877), which calls `classifyCell` (classify.js:107). The two comments also state one fact twice. [A]
- tests/ladder-tests.js:348 and 424-425, group heading and comment: "the exponent of scientific notation is an identifier among words" is false for an exponent with no leading zero: "about 1.2E+12 units" holds a stretch over "12". [A]
- Scientific notation inside words or in a cell with a superscript: the two parts read as two numbers, so "about 1.2E+12 units" holds one number stretch over "1.2" and one over "12", and the exponent rounds: the text shows "1E+10", a hundredth of the size. An exponent with a leading zero ("1.2E+05") keeps its digits. Decision: read such a number as one number inside words, or leave all of it as written. Recommended: leave it as written, because a wrongly rounded exponent misleads a reader and the text is rare. [B]
- A footnote letter in a superscript between a year and its era marker ("2898<sup>a</sup> AD") hides the era marker, so the year rounds as a number, to "3,000". Dates and identifiers are read with superscripts blanked; the era-year read is not. Decision: read era years with superscripts blanked too. The cost: an era marker that is itself a superscript ("2898 <sup>AD</sup>"), held today, would no longer count unless both texts are read. Recommended: read both texts, since a year that changes is wrong and a held number is not. [B]
- A cell with an empty or hidden superscript tag skips the whole-cell reading, though its text holds no superscript: "4165 5512" beside an empty tag rounds as two numbers, and alone it stays as written. The cause is a separate "holds a superscript" fact that the caller passes beside the list of superscript spans. Decision: drop that fact and use the list of spans alone. Recommended: yes; it fixes the difference and removes one input from the ladder. [B]
- The ladder searches each cell's text for identifiers up to three times: for addresses, for an identifier that fills the cell, and for identifiers inside text. One search returns all three answers. One full search took about a quarter of the ladder's time on seven sample cells. Decision: merge them into one search. It changes no result, but the tests call the two functions it would remove, so the tests change too. Recommended: yes, at low priority. [B]

## Steps not followed

- Section 1, "edit no other file than the findings file": before its findings were complete, the find subagent also created probe scripts, in the git-ignored scratch folder and `/tmp`, to test claims against the running code. It edited no repository file in that time.
- Section 3, "Edit no files": the review subagent created temporary scripts in `/tmp` to compare the ladder before and after the commit. It edited no repository file.

## Report

### chrome-extension/core/ladder.js

Decisions for the product manager (Group B):

- Scientific notation inside words or in a cell with a superscript: the two parts read as two numbers, so "about 1.2E+12 units" holds one number stretch over "1.2" and one over "12", and the exponent rounds: the text shows "1E+10", a hundredth of the size. An exponent with a leading zero ("1.2E+05") keeps its digits. Decision: read such a number as one number inside words, or leave all of it as written. Recommended: leave it as written, because a wrongly rounded exponent misleads a reader and the text is rare. [B]
- A footnote letter in a superscript between a year and its era marker ("2898<sup>a</sup> AD") hides the era marker, so the year rounds as a number, to "3,000". Dates and identifiers are read with superscripts blanked; the era-year read is not. Decision: read era years with superscripts blanked too. The cost: an era marker that is itself a superscript ("2898 <sup>AD</sup>"), held today, would no longer count unless both texts are read. Recommended: read both texts, since a year that changes is wrong and a held number is not. [B]
- A cell with an empty or hidden superscript tag skips the whole-cell reading, though its text holds no superscript: "4165 5512" beside an empty tag rounds as two numbers, and alone it stays as written. The cause is a separate "holds a superscript" fact that the caller passes beside the list of superscript spans. Decision: drop that fact and use the list of spans alone. Recommended: yes; it fixes the difference and removes one input from the ladder. [B]
- The ladder searches each cell's text for identifiers up to three times: for addresses, for an identifier that fills the cell, and for identifiers inside text. One search returns all three answers. One full search took about a quarter of the ladder's time on seven sample cells. Decision: merge them into one search. It changes no result, but the tests call the two functions it would remove, so the tests change too. Recommended: yes, at low priority. [B]

Group A: 16. Group B: 4. Cleanups made: 16.

Judgement calls and reverted cleanups (none was reverted):

- The quoted-cell check now has a shorter name and one pattern in place of three tests. A comparison of the ladder before and after on 300,000 random texts gave no difference.
- The comment on the held values no longer restates that each value follows its own switch, because the design document and the comment on dates and times both state it.
- The repeated reason that an address holds the dates inside it stays in both the design document and the ladder, because the design document gives each rule with its reason.

Group B findings from the review: none.

Group A findings from the review, left unmade because the reviewer marked each as one that can stay:

- `chrome-extension/tests/ladder-tests.js`, line 348 (group heading) and lines 423-425 (comment): the text says an exponent with a leading zero is an identifier among words. That holds for "1.2E+05" and not for "1.2E05", where the "E" touches the digits. An exact version says "a signed exponent with a leading zero".
- `chrome-extension/core/ladder.js`, lines 191-194: a value whose switch is off now counts as "held", but the comment on dates and times names the switch apart from its list of held values. Adding "or a value whose switch is off" would settle it.

Totals: 1 file, 16 Group A, 4 Group B, 16 cleanups made, 2 review findings left unmade.

Remaining files for the next run: none, because the input held one file.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 9 min · 3.7M tokens · 88% cached · 10% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  162k    97%     2%
find                first  1     5 min   2.7M    90%     8%
review              first  1     3 min   906k    80%     18%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     9 min  3.7M    88%     10%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 80k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  232    1      81k               82k

Find and review, by file
File                             Lines  Findings    Find  Review
chrome-extension/core/ladder.js  232    16 A / 4 B  2.7M  906k
```

## Run

- Agent: Claude Code. LLM: Claude Opus 5.6 (`claude-opus-5-6`), for the orchestrator agent and both subagents (checked in the subagents' logs).
- Mode: `full`. Branch: `refactor/asx-20261222`, local only.
- Start: 2026-12-22T22:31:57Z.
- Not done, by the benchmark's rules: the push and the pull request.

### Commits

- `98f0cf45af779a793f685c5156628834a213b23b` refactor: correct the comments and simplify two tests in core/ladder.js

There is no follow-up commit, because the review led to no change.

### Reviews

Round 1, on `98f0cf45`: APPROVE. No defect in the branch's own changes, no defect on main, no Group B finding, and the two trivial Group A findings above. The reviewer compared the ladder before and after the commit on 600,000 random texts and found no difference. No second round ran: the first returned APPROVE, and no follow-up commit exists.

### Test suites

The find subagent ran the four suites before its commit, and the orchestrator agent ran them again on the commit, with the same results:

- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node chrome-extension/tests.js`: 6719 passed, 0 failed
- `node claude-code-plugin/tests.js`: 140 passed, 0 failed
- `node scripts/build-sheets.js --check`: passed
- `node scripts/comment-pointers.js --check`: 67 pointers to 42 comments passed

### Issue drafts

None. The review returned no defect on main, and the skill opens an issue for that kind of finding alone.

### Comments checked

The find subagent's line for each numbered comment of the input file. Line numbers are those before the commit.

1. Header (3-20): the callers and the four source values. Callers: `const { classification, columnIndex } = classifyTableCell(` (detect.js:374), `classifyTableCell(cellObj, rowIndex, opts, rangeParse.ranges)` (content.js:877), `classifyCell({ text: value, rowIndex: r, ...` (entry.js:104, text cells alone), `classifyCell(cell, settings)` (text-table.js:20): true. "from the piece layout": `const digitsSpanPieces = layout.original.filter(` (classify.js:106) true on a page, false in the plugin (markdown-adapter.js:216). Load order: `core/ladder.js` follows `core/identifiers.js` in manifest.json and build-sheets.js: true. The comment on the quoted cell (22-23), listed under the same number: `if (isWholeCellQuoted(trimmedText)) return { stretches: [] };` (212) true; the reason, a direct quote, is not in the code.
2. `blankRanges` (29-32): blanks keep positions. `blanked.fill(' ', r.start, r.end)` (39) replaces one character by one: true.
3. The one array (35-37): one copy in all. `const blanked = text.split('')` (38) stands outside the loop: true. The cost it avoids is not in the code.
4. `readDatesAndTimes` (43-48): each reader reads the text with earlier spans blanked, in the order ISO date-time, date, clock time. `findISODateTimes(text)` (50), `findDates(dateText)` (52), `findClockTimes(blankRanges(dateText, dates))` (53): true. "T" or a space: `[T ]` in ISO_DATE_TIME_RE (dates.js:227): true.
5. `readDatesAndTimesHoldingRanges` (60-72): a value that overlaps a held range is marked whole. `(isInHeldRange(v) ? { ...v, isHeld: true } : v)` (75): true. The held ranges are `[...markupRanges, ...addressRanges]` (226): true. The bare-year claim is false: `for (const line of text.split('\n'))` (dates.js:188) reads one per line. The second read runs once: one `findDates(blankRanges(text, heldValues))` (79): true.
6. `dateTimeStretches` (88-98): the held cases. `options.simplifyDates && !d.isHeld && !d.impossible` (100), `!t.continuesANumber` (101), `(t.meridiem || !hasMeridiemTime)` (113): true. "A held clock time with an AM/PM still counts": `times.some((t) => t.meridiem)` (102) true for a held range, false for `{ impossible: true, start, end }` (dates.js:255). Separator: `end: separator.end, separator` (108) and `+ ' '` (table.js:99): true.
7. `maskedRanges` (117-123): one list, and every overlapping number is held. The returned array (125-133) and `.filter((m) => !isMasked(masked, m))` (233): true, except an exponent, which `isMasked` lets through. The identifier reader's text: `getIdentifierMaskedRanges(textWithoutSuperscripts)` (129): true, but so is line 132 for month-days.
8. `readNumberCell` (136-142): read only with no date or time: `dateTimeSpans.length > 0 ? extractNumbersInText(text) : readNumberCell(` (229-231): true. "digits alone": `pureNumberSpan(text)` (156) true for a pure cell; `matchUnitNumber("-4.91tn")` gives "-4.91": false.
9. Superscript check (144-147): no whole-cell shape is tested. `if (hasSuperscript) return extractNumbersInText(text);` (148) precedes every shape: true. The mask: `...superscriptRanges` (130): true.
10. Identifier check (150-152): placed before the number reader, which reads "0012345678" as a number. Line 153 precedes `toNumber(text)` (155), and `toNumber("(0012345678)")` returned -12345678 in a run: true.
11. `isMasked` (164-172): identifier ranges end at the "E". `range.isIdentifier ? digitsEnd : end` (177): true. "only when toNumber reads the whole cell": DIGIT_RUN_PATTERN holds no letter, so the other two reads give no "E": true. The superscript example is false: line 148 returns before `toNumber`.
12. `classifyCell` (185-203): the stretch shapes. `{ kind: 'number', start: ..., end: ..., num: match.num }` (181), `takesPadding: true` (182), `{ kind: 'date', ...d }` (112), `{ kind: 'time', ...t }` (113), `.sort((a, b) => a.start - b.start)` (237): true. "never read its characters" is false: `extractNumbersInText(text)` (230). `split: true` (placement.js:80): true. Post-pass: `s.kind !== 'date'` (table.js:76) removes stretches too, so "settles" alone is incomplete.
13. Blanked superscripts (214-218): ordinal suffixes stay in the text. `!isOrdinalSuffix(text.slice(r.start, r.end))` (219): true. "the date reader" is false for `getEraYearMaskedRanges(text)` (131); true for lines 129, 132, 225, and 226.
14. Addresses (221-224): dates and times inside are held as in a link. `[...markupRanges, ...addressRanges]` (226): true. Its numbers: `getIdentifierMaskedRanges` keeps the address shape, because `inText` is false only for digits and whitespace (identifiers.js:295): true. That a changed date breaks the address is not in the code.

Findings: A 16, B 4
