# Refactor benchmark session

## Findings

- ladder.js:10-20, header: "literal row number" is false, since the callers count rows and columns from 0 (`rowIndex === 0` is the first row, numbers-in-text.js:141) and the vocabulary's literal row number starts at 1; "(from the piece layout)" is false in the plugin, where the markdown adapter splits the text at line breaks (markdown-adapter.js:216); "parsed once per table" is a caller's detail. [A]
- ladder.js:29-32, blankRanges comment: its second sentence says the same thing twice. [A]
- ladder.js:68, readDatesAndTimesHoldingRanges comment: "reads a bare year only when the text holds nothing else" is false, since findBareYears reads one on each line of "2024" above "2025" (dates.js:176-190). [A]
- ladder.js:117-123, maskedRanges comment: it names the identifier reader alone as reading the text with its superscripts blanked, and the month-day read takes the same text (ladder.js:132); "an entry" names the masked range by another word. [A]
- ladder.js:136-142, readNumberCell comment: "one match over its digits alone, so the write-back leaves a sign" is false for a unit number with a minus sign ("-4.91tn" gives a stretch over "-4.91"); "a suffix" is the magnitude suffix; the list of marks repeats the comment on pureNumberSpan (numbers-in-text.js). [A]
- ladder.js:144-147, superscript comment: it says the classified text "is not the text the page shows", but the vocabulary defines that text as the text the browser shows; what differs is the number. [A]
- ladder.js:164-172, isMasked comment: longer than its content needs, and it names a superscript as a case for the exponent digits, which cannot occur because a cell with a superscript gives no match that holds an "E" (ladder.js:148). [A]
- ladder.js:196-200, classifyCell comment: "the readers after it never read its characters" is false, since extractNumbersInText reads the whole text (ladder.js:230) and isMasked then drops the numbers in it; "the filters below hold a number" leaves out readNumberCell, which holds an identifier that fills the cell (ladder.js:153). [A]
- ladder.js:200-201, classifyCell comment: "The column post-pass settles the day and month of an ambiguous date stretch" leaves out that it removes the stretch in a mixed or ambiguous column (table.js, resolveAmbiguousDates). [A]
- ladder.js:214-218, classifyCell comment: it says the date reader reads the text with each superscript blanked, but the era years, which are part of the date reader, are read from the text as given (ladder.js:131). [A]
- ladder.js:208, classifyCell: `trimmedText` is a constant with one reader, two checks below it. [A]
- tests/ladder-tests.js:164, comment: `"20 <sup>15</sup>" flattens to "20 1015"` is false; the cell is "20 10<sup>15</sup>". [A]
- tests/ladder-tests.js:348 and 423-425, group heading and comment: "a scientific-notation exponent is an identifier among words" is false without a leading zero; "about 1.2E+12 units" gives stretches over "1.2" and "12". [A]
- tests/ladder-tests.js, comment on the group "Each number, date, and time in a cell follows its own switch": it says each row runs through the placement step, but simplifyColumn runs that step only for a cell given text pieces (helpers.js:107), and no row gives any. [A]
- tests/ladder-tests.js, comment on the group "Currency padding": "under the shipped defaults" is false, since simplifyColumn turns Times on (helpers.js:102) and the shipped default is off (constants.js:24). [A]
- tests/helpers.js:96-100, simplifyColumn comment: it says every text goes through the placement step, but only a cell given text pieces does (helpers.js:107). [A]
- tests/source-checks-tests.js:496-498 and 506-508, comments: "content.js only calls classifyCell" is false; content.js holds no classifyCell call and passes its options to classifyTableCell (content.js:877). [A]
- tests/detection-tests.js:128, comment on the data test: "the classification ladder rounds it" is false; the ladder rounds nothing, and a cell counts when its classification holds a stretch (detect.js:374-376). [A]
- tests/rounding-pass-tests.js:3055-3059, comment: it calls the max magnitude and the formatting the ladder's logic, but the table step holds both (table.js), and it writes "max_mag" for the max magnitude. [A]
- ladder.js:131, a year with a footnote letter after its era marker rounds: "2898 AD" with a raised "a" becomes "3,000 AD" with the raised "a", because the era years are read from the text with the footnote joined on. Decision: read them with footnotes left out, as dates already are. Recommended, because a changed year is wrong and the fix is one word of code. [B]
- ladder.js:229-231 with numbers-in-text.js, a number in scientific notation among words rounds as two numbers: "about 1.2E+12 units" becomes "about 1E+10 units", one hundred times too small. Decision: leave such a number as written, or round it as one number as a cell that holds it alone does. Recommended: leave it as written, because the shown value is wrong today and holding it is the smaller change. [B]
- ladder.js:148, a cell that is only an identifier rounds when a footnote mark follows it: "4165 5512" stays as written, and "4165 5512" with a raised "1" becomes "4,000" beside an unchanged second group; an ISBN without the word "ISBN" breaks up the same way. Decision: test the whole cell for an identifier with its footnotes left out. Recommended, because a rounded identifier is wrong and the reader cannot tell. [B]
- ladder.js:148 and 206, the caller sends both the places of the superscripts and a separate yes-or-no for whether the cell holds one. The two differ only for a superscript with no visible text, and there "4165 5512" rounds to "4,000 5,500" though the cell shows nothing raised. Decision: drop the yes-or-no and use the places alone. Recommended, because it removes a field and that wrong rounding. [B]

## Steps not followed

- Section 1, the check of each numbered item: the 14 lines under `## Checked` were written in one command after the whole reading, not one at a time as each comment was checked, and line 1 covers two comments because the script joins them.
- Section 1, reading the matching test names and group headings: read in full only in the ladder tests. In the number, detection, rounding pass, redaction, table step, input step, and plugin tests, only the lines that name the ladder or its functions, and the text around some of them, were read, so a false test name elsewhere in those files could be missed.
- Section 1, the script's test list: the expression left out `classifyAt`, the test helper most ladder tests call, so the script did not mark retired words in test names that match only through that helper; the ladder tests were read by eye instead.

## Report

### chrome-extension/core/ladder.js

- ladder.js:131, a year with a footnote letter after its era marker rounds: "2898 AD" with a raised "a" becomes "3,000 AD" with the raised "a", because the era years are read from the text with the footnote joined on. Decision: read them with footnotes left out, as dates already are. Recommended, because a changed year is wrong and the fix is one word of code. [B]
- ladder.js:229-231 with numbers-in-text.js, a number in scientific notation among words rounds as two numbers: "about 1.2E+12 units" becomes "about 1E+10 units", one hundred times too small. Decision: leave such a number as written, or round it as one number as a cell that holds it alone does. Recommended: leave it as written, because the shown value is wrong today and holding it is the smaller change. [B]
- ladder.js:148, a cell that is only an identifier rounds when a footnote mark follows it: "4165 5512" stays as written, and "4165 5512" with a raised "1" becomes "4,000" beside an unchanged second group; an ISBN without the word "ISBN" breaks up the same way. Decision: test the whole cell for an identifier with its footnotes left out. Recommended, because a rounded identifier is wrong and the reader cannot tell. [B]
- ladder.js:148 and 206, the caller sends both the places of the superscripts and a separate yes-or-no for whether the cell holds one. The two differ only for a superscript with no visible text, and there "4165 5512" rounds to "4,000 5,500" though the cell shows nothing raised. Decision: drop the yes-or-no and use the places alone. Recommended, because it removes a field and that wrong rounding. [B]

19 Group A findings, 4 Group B findings, 19 cleanups made.

Checked: ran the ladder on each Group B example.

Judgement calls:

- The comments in four test files outside the ladder tests (the helpers, the source checks, the detection tests, and the rounding pass tests) were corrected in the same commit, because each made a false statement about the classification ladder or about the tests that use it.
- In the source checks, one of two comments was removed and the other rewritten, because both made the same false statement about which function the content script calls.
- The comment on what the classification ladder holds now states the gap for years with an era marker as it is today. If the product manager approves the first decision above, that exception goes from the comment too.
- The README states that a cell with a superscript skips the whole-cell identifier test, so the decision about footnoted identifiers would also change that sentence.
- No Group A cleanup was left out or reverted.

Group A findings of the review, left unmade because the reviewer marked each as one that can stay:

- The ladder's header comment says the plugin's markdown adapter "passes" two values. The adapter derives them, and the text table step makes the call, so "supplies" would be more exact.
- The comment over the ladder tests for mixed cells says each row runs through the ladder and the table step. That holds for the rows under it, and one separate assertion later in the section also runs the placement step.

The review returned no Group B finding, and no cleanup was reverted.

Totals: 1 file, 19 Group A findings, 4 Group B findings, 19 cleanups made, and 2 more Group A findings from the review left unmade.

### Remaining files

None. The input held one file.

### Cost report

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 6 min · 3.4M tokens · 86% cached · 13% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  418k    97%     2%
find                first  1     5 min   2.1M    87%     11%
review              first  1     1 min   896k    79%     20%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     6 min  3.4M    86%     13%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 245k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  235    2      83k               173k

Find and review, by file
File                             Lines  Findings    Find  Review
chrome-extension/core/ladder.js  235    19 A / 4 B  2.1M  896k
```

## Session record

- Agent and LLM: Claude Code, Claude Opus 5.6 (claude-opus-5-6). Both subagents ran on the same LLM, read from their transcripts, with no model or effort passed.
- Branch: `refactor/asx-20261222`, from main at 8b771614. Not pushed, and no pull request opened, as the session's rules say.

### Commits

- e6f1c9c91daf5f36e7bc29ed30c58a57b2a77966 refactor: correct the comments of core/ladder.js and its tests

### Reviews

- Round 1, on e6f1c9c9: APPROVE. No defect in the branch's own changes and no defect on main. Two Group A findings, both very low severity and both marked as able to stay; the report above holds them.
- No follow-up commit and no second round: the first round returned APPROVE and nothing changed after it.

### Test suites

The find subagent ran these once, on the changes it then committed. Results read from its transcript:

- `node chrome-extension/tests.js`: 6719 passed, 0 failed
- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node claude-code-plugin/tests.js`: 140 passed, 0 failed

### Issue drafts

None. The review returned no defect on main.

Findings: A 19, B 4
