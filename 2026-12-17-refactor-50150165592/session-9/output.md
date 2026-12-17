## Findings

chrome-extension/core/ladder.js:68-71 — The bare-year comment says the text must hold nothing else, omitting the multiline case; core/dates.js:143-145 and docs/vocabulary.md:87 allow every non-blank line to be one bare year, so state that rule. [A]
chrome-extension/core/ladder.js:139,144 — These shared-core comments say "the page" for text that also comes from Sheets and markdown; use the canonical "source", or extension-specific wording for the superscript example. [A]
chrome-extension/core/ladder.js:197-200 — The claim that later readers never read a held value's characters is false: lines 230-236 pass the original text to extractNumbersInText and only then filter overlapping matches; say later stretches do not cover those characters. [A]
chrome-extension/tests/ladder-tests.js:4-242 — The direct classification test names and group headings carry the mechanism prefixes `classifyCell_` and `classifyCell:`, contrary to the test-name rule; rename the groups for their behaviors and the tests for their inputs and expected results. [A]
chrome-extension/tests/ladder-tests.js:195-205 — `classifyCell_unitNumbers` groups "$45.67" with unit numbers, but the vocabulary defines that row as a pure cell because it has no magnitude suffix or currency code; rename or regroup the cases to state their behavior. [A]
chrome-extension/tests/ladder-tests.js:556-559 — `plainNumberKeepsItsSign` calls whole-cell "1,234" a plain number and its assertion calls it bracketed; use pure-cell or unbracketed wording that matches the input and vocabulary. [A]

## Judgement calls

- Used "source" in both shared-core comments because the same rules cover page, Sheets, and markdown text.
- Kept "$45.67" in the whole-cell case table and named the group for both pure cells and unit numbers.
- Named the unbracketed "1,234" case as a positive pure cell because its input has no explicit sign.

## Steps not followed

None.

## Run

- Agent: OpenCode.
- LLM: Kimi K3.1 Pro (`moonshotai/Kimi-K3.1-Pro`), through DeepInfra.
- Subagents: OpenCode general subagents, with no model or effort override.
- Mode: `full`.
- Branch: `refactor/asx-20261217`.
- Start time: `2026-12-17T20:28:48Z`.
- Input: `chrome-extension/core/ladder.js`; no files remained for another run.
- The findings file was read in full and deleted after the cost report.

## Commit

- `80b8959ce4e64530f8095584f9035f2134ee35f2` — `refactor: clarify ladder.js comments and test names`

## Reviews

### File review, round 1

- Verdict: **APPROVE**.
- Findings: None.
- The reviewer confirmed that the diff contains comment and test-name cleanup only, with no caller or page behavior changes.

### Whole-branch check

- Result: No findings.
- The full diff against `main` contains no newly false text or disagreements between changed files.

### Additional review findings

- Group B findings from the review and check: None.
- Group A findings left unmade: None.
- Defects on main: None.

## Tests and checks

### Final branch, run by the orchestrator agent after all edits

- `node chrome-extension/tests.js`: 6,248 passed, 0 failed.
- `node js/tests.js`: 913 passed, 0 failed.
- `node js/doc-tests.js`: 90 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed.
- `node scripts/build-sheets.js --check`: passed.
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed.
- `scripts/check-vocab.sh --range main HEAD`: passed.
- `git diff --check main`: passed with no output.
- Working tree: clean.

### Baseline, run before the cleanup commit

- `node chrome-extension/tests.js`: 6,248 passed, 0 failed.
- `node js/tests.js`: 913 passed, 0 failed.
- `node js/doc-tests.js`: 90 passed, 0 failed.
- `node claude-code-plugin/tests.js`: 112 passed, 0 failed.
- `node scripts/build-sheets.js --check`: passed.
- `node scripts/comment-pointers.js --check`: 58 pointers to 39 comments passed.

### File reviewer

- Extension suite: 6,248 passed.
- JavaScript suite: 913 passed.
- Documentation examples: 90 passed.
- Plugin suite: 112 passed.
- Sheets build check: passed.

## Refactor report

### `chrome-extension/core/ladder.js`

Group B findings: None.

Group A: 6; Group B: 0.

Judgement calls:

- Used “source” in both shared-core comments because the same rules cover page, Sheets, and markdown text.
- Kept “$45.67” in the whole-cell case table and named the group for both pure cells and unit numbers.
- Named the unbracketed “1,234” case as a positive pure cell because its input has no explicit sign.

Totals: Group A 6, Group B 0.

## Cost

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 23 min · 7.7M tokens · 89% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  1.1M    85%     0%
find                first  1     9 min  1.0M    87%     0%
action              first  1     7 min  4.3M    94%     0%
review              first  1     3 min  658k    73%     0%
check               first  1     3 min  572k    86%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     23 min  7.7M    89%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 96k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  240    16     48k               925k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  240    6 A / 0 B  1.0M  4.3M    658k
```

## Issue drafts

None.

Findings: A 6, B 0
