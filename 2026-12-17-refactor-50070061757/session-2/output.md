## Findings

- chrome-extension/core/ladder.js:121 and 169 call the identifier reader "the identifier scan"; the vocabulary term is "identifier reader" (docs/vocabulary.md:101), as the other core comments use it. [A]
- chrome-extension/core/ladder.js:95-97 says the date stretch covers an ISO date-time's separator when its time is held, but dateTimeStretches also covers the separator when the times switch is off (the time takes no stretch), so "dateTimeStretches" matches a date that changes beside an unchanged time. [A]
- chrome-extension/tests/ladder-tests.js:165 says `"20 <sup>15</sup>" flattens to "20 1015"`, but that markup flattens to `"20 15"`; the test text `"20 1015"` with superscript at 5 to 7 corresponds to `"20 10<sup>15</sup>"`. [A]

## Steps not followed

None.

## Run details

- Agent: opencode
- LLM: DeepSeek V4.1 Flash 1214 (provider: DeepInfra)
- Branch: refactor/asx-20261217
- Mode: full
- Run start (UTC): 2026-12-17T14:00:37Z

### Commits

- 629dab6eb81d7ee867143e2fb9f62ec6efe459df refactor: align ladder comments and test markup

### Reviews

- Review of chrome-extension/core/ladder.js (commit 629dab6eb81d7ee867143e2fb9f62ec6efe459df): APPROVE. No findings.
- Check of branch refactor/asx-20261217: no findings.

### Test suites

- `node scripts/build-sheets.js --check`: passed
- `node chrome-extension/tests.js`: passed (6248)
- `node js/tests.js`: passed (913)
- `node js/doc-tests.js`: passed (90)

### Issue drafts

None.

### Chat reply

chrome-extension/core/ladder.js: Group A 3, Group B 0. No Judgement calls.

Total: Group A 3, Group B 0 across 1 file.

```text
Refactor cost: refactor/asx-20261217, mode full, 1 files (estimates)
Elapsed 9 min · 3.1M tokens · 93% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  586k    93%     0%
find                first  1     6 min   1.7M    93%     0%
action              first  1     2 min   623k    96%     0%
review              first  1     1 min   79k     87%     0%
check               first  1     <1 min  128k    83%     0%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     9 min  3.1M    93%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 126k)
File                             Lines  Turns  Context at start  Tokens
chrome-extension/core/ladder.js  241    7      49k               355k

Find, action, and review, by file
File                             Lines  Findings   Find  Action  Review
chrome-extension/core/ladder.js  241    3 A / 0 B  1.7M  623k    79k
```

Findings: A 3, B 0
