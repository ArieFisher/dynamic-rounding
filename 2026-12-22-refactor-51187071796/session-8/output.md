## Findings

- `chrome-extension/core/ladder.js:120` — "classifyCell holds every number that overlaps an entry" is false: `isMasked` tests an identifier range only against the digits before a first "E" (lines 174-177), so a number whose exponent overlaps an identifier range still rounds. Point to `isMasked` instead. [A]
- `chrome-extension/core/ladder.js:140` — "a suffix" uses the retired synonym for the vocabulary term "magnitude suffix". [A]
- `chrome-extension/core/ladder.js:214` — "each superscript span blanked" is false: lines 219-220 blank only non-ordinal superscript spans and keep an ordinal suffix as part of its date. Say "each non-ordinal superscript span". [A]
- `docs/vocabulary.md:107` — "it reads dates and times with each superscript blanked" is false for an ordinal suffix superscript, which lines 219-220 keep. Say "each non-ordinal superscript". [A]
- `docs/vocabulary.md:107` — "A number that overlaps a masked range, a date, or a time stays as written" omits the identifier-range exception in `isMasked` (lines 174-177): in "1.2E+05" the identifier range "05" overlaps the number, yet the number rounds. Point to the `isMasked` comment for that exception. [A]

## Steps not followed

None.

## Run details

Agent: opencode
LLM: DeepSeek V4.1 Flash 1214 (deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214)

## Commits

- `75a9880a542ad61f3b24091de29578c2a856ed2f` — refactor: correct ladder comments and masked range rules
- `5d8f491a6770852bc0060ac728dd8b98363458be` — refactor: align ladder comment and vocabulary wording

## Reviews

First review: APPROVE.

- Group A, low — `chrome-extension/core/ladder.js:121-122` (also copied into `claude-code-plugin/hooks/library.js:1653` and `js/round_dynamic.js:1659`): the `maskedRanges` comment says the identifier reader reads the text without "its superscripts", but `classifyCell` blanks only non-ordinal superscripts (lines 221-222), and the branch's updated `classifyCell` comment and vocabulary rule now say "non-ordinal". Change it to "without its non-ordinal superscripts" and rebuild the generated libraries.
- Group A, low — `docs/vocabulary.md:107`: the rule says the ladder "finds markup ranges and addresses before any date or time", but markup ranges are supplied by the caller as input to `classifyCell` (see the ladder header and line 207); only addresses are found in the ladder. Reword to say it takes the markup ranges and finds addresses before any date or time.

Both Group A findings were made in the follow-up commit.

Second review: APPROVE.

No findings. The follow-up commit resolves both prior Group A items, and the generated libraries match the source change.

## Tests

- `node js/tests.js` — 916 passed, 0 failed
- `node js/doc-tests.js` — 92 passed, 0 failed
- `node chrome-extension/tests.js` — 6719 passed, 0 failed
- `node claude-code-plugin/tests.js` — 140 passed, 0 failed
- `node scripts/build-sheets.js` — rewrote `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`
- `node scripts/comment-pointers.js` — wrote `docs/code-reasons.md` from 43 comments

## Issue drafts

None.

## Final reply

chrome-extension/core/ladder.js: Group A 5, Group B 0, cleanups made 5. No Group B findings. Judgement call: I pointed the masked range rule in the vocabulary at the `isMasked` comment and tagged that comment, so the identifier exception's reason stays beside the code instead of being repeated in the document.

Totals: Group A 5, Group B 0, cleanups made 5.

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 41 min · 5.2M tokens · 94% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     1 min   406k    86%     0%
find                first  1     20 min  2.7M    95%     0%
review              first  1     12 min  1.2M    91%     0%
orchestrator agent  fixes  1     6 min   661k    99%     0%
review              fixes  1     1 min   250k    99%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     34 min  4.3M    93%     0%
fixes  -     -     7 min   911k    99%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 88k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  241    5      59k               318k

Find and review, by file
File                             Lines  Findings   Find  Review
chrome-extension/core/ladder.js  241    5 A / 0 B  2.7M  1.2M
```

Findings: A 5, B 0
