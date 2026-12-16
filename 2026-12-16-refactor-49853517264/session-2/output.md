# Refactor pass: chrome-extension/core/ladder.js

## Findings

- ladder.js:5-8, header comment: says classifyTableCell calls classifyCell "for the rounding pass, the lens preview, and the data test", but the one simplification pass in content.js (simplifyTableCells, readDataset/readDatasetMetrics) also serves the lens metrics, the lens choice, and the capture; reword to "for the simplification pass (which also feeds the lens preview, the lens metrics, the lens choice, and the capture) and the data test", or shorter "for the simplification pass and the data test". [A]
- ladder.js:18-19, header comment: "The bare names the ladder calls come from the core folder's number files" is false in part: isInRanges comes from core/settings.js, isOrdinalSuffix/findDates/findClockTimes/findISODateTimes from core/dates.js, getAddressRanges/getIdentifierMaskedRanges/matchIdentifierShape from core/identifiers.js; reword to "from the core folder's files loaded ahead of this file". [A]
- ladder.js:95-97, dateTimeStretches comment: "When an ISO date-time's date changes and its time is held, the date stretch covers the separator" — the code (line 105-108) covers the separator whenever the time takes no stretch, including the times switch off (ladder-tests.js:117 "... when simplifyTimes is false"); reword to "and its time does not change". [A]
- ladder.js:120, maskedRanges comment: "classifyCell holds every number that overlaps an entry" — "entry" is a retired synonym (classified cell) and reads ambiguously here; reword to "overlaps one of them". [A]
- ladder.js:62, readDatesAndTimesHoldingRanges comment: "overlaps a held range: a markup range or an address" coins "held range", a term with no vocabulary row; reword to "overlaps a markup range or an address" (the parameter name heldRanges can stay or become markupAndAddressRanges). [A]
- chrome-extension/lib/dr-table/classify.js:94 and claude-code-plugin/hooks/markdown-adapter.js:207 compute digitsSpanPieces with the same expression (`pieces.filter((piece) => /\d/.test(piece)).length > 1`), the input classifyCell's header (ladder.js:17-18) describes; merge into one shared core function both adapters call (rebuild with node scripts/build-sheets.js). [A]
- chrome-extension/tests/ladder-tests.js:443 and 445, test names: "gives one stretch over \"1.2\"" while every sibling name says "holds one number stretch over"; reword to "holds one number stretch over \"1.2\"". [A]
- ladder.js:61-66, 88-94, 120, 196-201 (comments and the isHeld field) and docs/design.md:54: "held"/"hold" stand for "stays as written", a concept with no docs/vocabulary.md row, and the wording collides with the state verb "holds" the writing rules use ("classifyCell holds every number", "the filters below hold a number" read as containment). Decision: add a vocabulary row for "held" (a value the ladder leaves as written and gives no stretch), or replace it with "stays as written" in the ladder, its tests, and the design document. [B]

## Steps not followed

- Step 1: git set origin/main as the branch's upstream when it created the branch from origin/main; I unset the upstream right after, so the branch ends with none.
- Check finding (rounding pass versus simplification pass): the skill says to make a Group A finding as given. In place of renaming "rounding pass" to "simplification pass" in the four places the check named, I changed the ladder header, a line already in the branch's diff, back to "rounding pass". The term "rounding pass" appears in about 20 places, a test piece's file name included, so the rename would have grown the diff far past the file; the one-line edit removes the same disagreement.

## Run

- Agent: Claude Code. LLM: Claude Opus 5.5 (claude-opus-5-5). Subagents: general-purpose type, on the session LLM and effort (no model or effort passed).
- Mode: full. Branch: refactor/asx-20261216 (not pushed; no pull request, under the benchmark rules).

## Commits

- 144962f refactor: clean up chrome-extension/core/ladder.js
- 1b5a98d refactor: align the scientific notation test names in the ladder tests
- bea3127 refactor: name the rounding pass in the classification ladder header

## Reviews

- Review, round 1 (commit 144962f): APPROVE. One finding: nit, Group A — chrome-extension/tests/ladder-tests.js lines 432 and 436 still said "gives one (number) stretch" beside siblings that now say "holds one number stretch". Made in 1b5a98d.
- Review, round 2 (commits 144962f and 1b5a98d): APPROVE. No findings.
- Check (whole branch): no defects. One Group A finding — the ladder header said "the simplification pass" while chrome-extension/lib/dr-table/detect.js:256-259, docs/vocabulary.md (data test row), chrome-extension/README.md:180, and chrome-extension/tests/table-kinds-tests.js:239 call the same pass "the rounding pass". Resolved in bea3127: the ladder header now says "rounding pass".

## Tests

After the last commit (bea3127):
- node scripts/build-sheets.js --check: pass
- node js/tests.js: 907 passed, 0 failed
- node js/doc-tests.js: 90 passed, 0 failed
- node chrome-extension/tests.js: 6250 passed, 0 failed
- node claude-code-plugin/tests.js: 112 passed, 0 failed

## Reply (chat)

### chrome-extension/core/ladder.js

Group B:
- The ladder's comments, and one field name, use "held" to mean "the ladder leaves this value as written". The vocabulary has no row for that word, and it reads like the state verb "holds" (contains), so a sentence such as "the ladder holds every number" can be read two ways. Decision: add a vocabulary row for "held", or replace it with "stays as written" in the ladder, its tests, and the design document. Recommendation: replace it with "stays as written", which the vocabulary already uses, so no new term is needed.

Group A: 7, Group B: 1.

Judgement calls:
- The header comment says the ladder serves "the rounding pass and the data test", with no list of everything that pass feeds, because a longer list would go out of date. (The action subagent first wrote "simplification pass"; after the check, the orchestrator agent changed it to "rounding pass", the name the rest of the extension uses.)
- A parameter was renamed to say what it holds: markup ranges and addresses. An inner helper keeps the word "held" until the Group B decision above.
- The extension and the plugin each worked out, the same way, whether a cell's digits sit in more than one text piece. That is now one shared function in the ladder file that both call. Its name differs from the field it fills so the two do not clash.

Totals: 1 file; Group A 7 (plus 1 from the review and 1 from the check, both made), Group B 1.

### Cost report

```text
Refactor cost: refactor/asx-20261216, mode full, 1 files (estimates)
Elapsed 7 min · 5.6M tokens · 93% cached · 6% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  451k    97%     2%
find                first  1     2 min   1.2M    91%     8%
action              first  1     1 min   1.4M    94%     6%
review              first  1     1 min   961k    92%     8%
check               first  1     1 min   688k    88%     11%
orchestrator agent  fixes  1     2 min   749k    98%     1%
review              fixes  1     <1 min  176k    98%     1%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     5 min  4.7M    92%     7%
fixes  -     -     2 min  925k    98%     1%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 146k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  247    4      73k               305k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  247    7 A / 1 B  1.2M  1.4M    961k
```

## Issue drafts

None. No review or check returned a defect on main.

Findings: A 7, B 1
