# Refactor pass: chrome-extension/core/ladder.js

## Findings

File `docs/private/asx-20261217-chrome-extension-core-ladder.js.md`, as the find subagent wrote it:

- ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false. isInRanges sits in core/settings.js; findDates, findClockTimes, findISODateTimes, getEraYearMaskedRanges, and isOrdinalSuffix in core/dates.js; getAddressRanges, matchIdentifierShape, and getIdentifierMaskedRanges in core/identifiers.js. Write "from the core folder's other files, loaded ahead of this file". [A]
- ladder.js:121 (maskedRanges comment) and ladder.js:169 (isMasked comment): "the identifier scan" is a synonym for the vocabulary term "identifier reader" (the step that finds every identifier in a cell's text). Replace with "the identifier reader". [A]
- ladder.js:165-173, isMasked comment: more words than its content needs. "A match holds an 'E' only when toNumber reads the whole cell as one number" and the second example "1.2E−05" restate one point. Cut to: true when the match overlaps a masked range; an identifier range is tested against the digits before the first "E" only, because in a pure cell's scientific notation ("1.2E+05") the exponent belongs to the number though the identifier reader reads "05" as a leading-zero identifier; among words and in a cell with a superscript, extractNumbersInText reads "1.2" and "05" as two numbers, so "05" stays an identifier; every other masked range is tested against the whole match. [A]
- ladder.js:26, isWholeCellQuoted: `(trimmedText.match(/"/g) || [])` — the `|| []` never changes the result, because the `startsWith('"')` test before it guarantees at least one match. Drop it. [A]
- ladder.js:153-157, readNumberCell: the pure-cell branch copies numStr and index out of pureNumberSpan one field at a time. Write `return [{ ...pureNumberSpan(text), num }];` (pureNumberSpan returns exactly { numStr, index }). [A]
- ladder.js:211-213, classifyCell: three early returns each give `{ stretches: [] }`. Merge into one condition joined by `||`; the order of the tests and the truthy test of getExclusionReason stay, so the fail-closed test (ladder-tests.js, classifyCell_unknownExclusionFailsClosed) still holds. [A]
- chrome-extension/tests/source-checks-tests.js:495-497 and 504-505, comments in dateTimeSwitches_keysReachEveryReader: "content.js only calls classifyCell" and "content.js references them only transitively (via opts passed to classifyCell)" are false. `grep classifyCell chrome-extension/content.js` finds nothing; content.js:827 calls classifyTableCell, and lib/dr-table/classify.js:95 calls classifyCell. Correct both comments to name classifyTableCell (lib/dr-table/classify.js), which passes the options to classifyCell. [A]
- ladder.js:226-229, classifyCell: a pair of double quotes inside a cell holds its numbers as written (getQuoteMaskedRanges is a masked range) but not its dates or times, because only markup ranges and addresses join the held ranges that readDatesAndTimesHoldingRanges reads. Checked by running classifyCell: `Said "Jan 2020 sales of 12,345" up 23,456` gives a date stretch over "Jan 2020" and no stretch over 12,345; `Said "3:45 PM" ok 12,345` gives a time stretch over "3:45 PM". A quoted cell holds all three kinds, and a markup range holds all three. Decision: should quoted text inside a cell hold its dates and times too (add the quote ranges to the held ranges, and add quoted text to the design document's list of what holds every value inside it), or hold numbers alone as today. Changes what a user sees on a page. [B]
- ladder.js:52 and ladder.js:79: both calls of findDates add `|| []`, because findDates (core/dates.js:163, 194) returns null when it finds no date. These are its only callers outside the tests. Returning an empty list from findDates would remove both guards, but it changes an exported function's output, and number-tests.js:424 expects null. Decision: change findDates's return for no date to an empty list and update its tests. [B]

Judgement calls the action subagent wrote under `## Judgement calls` in the same file:

- In the comment on how a match is tested against a masked range, the finding suggested dropping the second example, "1.2E−05". I kept it, because it shows that an exponent written with the true minus character also counts, which the first example does not show, and it costs four words.
- In the same comment, I replaced "when the number reader reads the whole cell as one number" with the vocabulary term "pure cell", which means the same thing.

## Steps not followed

None.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (`claude-opus-5-5`). Every subagent ran as the general-purpose type, with no model or effort passed, so on the session's own LLM and effort.
- Mode: `full`. Branch: `refactor/asx-20261217`, from main at 9304e90, no upstream. Start time: 2026-12-17T19:14:12Z.
- Batch: `chrome-extension/core/ladder.js` (1 file; no files left for a next run).

## Commits

- `295179d` refactor: tidy chrome-extension/core/ladder.js (action subagent: the 7 Group A cleanups, plus the rebuilt Sheets library and plugin library)
- `315bdc0` refactor: restore the number files wording in the ladder header (orchestrator agent: fix for the check subagent's finding)

## Reviews

### Review of 295179d (review subagent, one round)

Verdict: **APPROVE**. Findings: none. The reviewer checked each change against the code: the removed `|| []` in the whole-cell quote test is unreachable; the spread in the pure-cell branch builds the same two fields; the merged early returns keep their order and short-circuit; the comment edits are true; no exported name, signature, or return value changed; no living document points to a ladder comment.

### Check subagent (whole branch, one round)

One finding:

- `chrome-extension/core/ladder.js:18-19` (and the same sentence in the generated `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`) — **defect in the branch's own changes.** The branch changed "the core folder's number files, loaded ahead of this file" to "the core folder's other files, loaded ahead of this file". "Other files" takes in `core/table.js`, which loads after the ladder in the manifest and the Sheets build, so the new text is false. "Number files" is the repository's defined name for `rounding.js` through `identifiers.js` (the comment in `lib/dr-number/index.js`, and the header of `core/table.js`), which covers `settings.js`, `dates.js`, and `identifiers.js`, so the original wording was correct.

Action: verified against `lib/dr-number/index.js:4` and the manifest's load order, restored the original wording, rebuilt the generated files, reran every suite, committed `315bdc0`. So the find subagent's first Group A finding was false, and the branch now leaves that sentence as it is on main.

## Tests

Run after the check's fix, on the branch head `315bdc0`:

- `node chrome-extension/tests.js`: 6248 passed, 0 failed
- `node js/tests.js`: 913 passed, 0 failed
- `node js/doc-tests.js`: 90 passed, 0 failed
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed
- `node scripts/build-sheets.js --check`: no difference
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed

The review subagent reported the same results on `295179d`.

## Issue drafts

None. No review or check returned a defect on main.

## Chat reply (step 5)

**chrome-extension/core/ladder.js**

Decisions for you (Group B):

- **Quoted text inside a cell keeps its numbers but not its dates or times.** When a cell holds words with a quoted passage, the numbers inside the quotes stay as written, but a date or a time inside the quotes still simplifies. In `Said "Jan 2020 sales of 12,345" up 23,456`, "Jan 2020" changes while 12,345 stays. A cell that is entirely quoted, and a link or code span, keep all three kinds. Choice: make quoted text keep its dates and times too (matching links and whole quoted cells), or keep today's numbers-only rule. This changes what a user sees on a page. Recommendation from the finding's evidence: keep all three kinds, so one rule covers every kind of held text.
- **The date finder returns "nothing" instead of an empty list when a cell has no date.** Both callers in the ladder add a fallback to cover that. Returning an empty list would remove both fallbacks, but changes the output of a shared function and one test that expects "nothing". Choice: change it, or leave it. This is internal tidiness with no user-visible effect.

Counts: Group A 7, Group B 2.

Judgement calls the action step made:

- In the comment on how a number with an exponent is checked against held ranges, it kept a second example ("1.2E−05") that the finding suggested cutting, because it shows that the true minus sign also counts.
- In the same comment, it used the vocabulary term "pure cell" in place of a longer phrase that means the same thing.

Group A finding left unmade, with its reason:

- The header comment's claim about where the ladder's helper functions come from: the find step called "number files" false and changed it to "other files". The check step showed the change false: "number files" is the repository's defined name for the files from `rounding.js` through `identifiers.js`, which all load before the ladder, while "other files" includes a file that loads after it. The original wording was restored.

Totals: 1 file, Group A 7 (6 made, 1 reverted as false), Group B 2.

## Cost report (step 8)

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 6 min · 7.5M tokens · 95% cached · 5% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  537k    98%     2%
find                first  1     3 min   3.1M    96%     3%
action              first  1     1 min   1.6M    95%     5%
review              first  1     1 min   778k    90%     9%
check               first  1     1 min   1.1M    92%     7%
orchestrator agent  fixes  1     <1 min  423k    98%     1%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     6 min   7.1M    95%     5%
fixes  -     -     <1 min  423k    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 224k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  238    4      75k               313k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  238    7 A / 2 B  3.1M  1.6M    778k
```

Step 6: the findings file was deleted after its lines were copied above. Step 7 (push and pull request) was skipped under benchmark rule 1. Step 9: the input held one file, so no files remain for a next run.

Findings: A 7, B 2
