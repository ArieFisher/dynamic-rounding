## Findings

- `chrome-extension/app/bus.js:16` header: "reports it after the change" uses the retired synonym "report" for publish; use "publishes it after the change". [A]
- `chrome-extension/app/bus.js:31` header: "reads the current value from the store" uses the retired synonym "store" for the application model; use "from the application model". [A]
- `chrome-extension/app/bus.js:57` topic comment: "The panel's requests" uses the retired synonym "panel" for the sidebar; use "The sidebar's requests". [A]
- `chrome-extension/app/bus.js:76-77` placement-fault comment: "A pillbox the view drew wrong" is false for a covered or hidden table pillbox and "pillbox" alone is retired; "index in the registry" differs from the vocabulary's "place in the registry"; say "A failed placement check: { code, place }, the fault code and the table's place in the registry." [A]
- `chrome-extension/app/bus.js:82-84` subscribers comment: the two-line comment and the inline "topic name -> Set<handler>" repeat the code; remove them. [A]
- `chrome-extension/app/bus.js:86-87` isKnownTopic comment: repeats the function name and the code; remove it. [A]
- `chrome-extension/app/bus.js:100-101` encodeMessage comment: repeats the code; remove it. [A]
- `chrome-extension/app/bus.js:137-138` deliverLocally comment: "the newest subscription first" is false, because a Set iterates in insertion order (oldest first); say "in subscription order". [A]
- `chrome-extension/app/bus.js:140-143` deliverLocally comment: the meta.tabId paragraph uses more words than its content needs; shorten it to "meta.tabId travels beside the payload, never inside it, so no handler mistakes it for data the publisher supplied." [A]
- `chrome-extension/app/bus.js:157-158` depth-guard comment: "As a general matter, and for all practical purposes, the cap can be said to sit far above..." is wordy and garbled; say "The cap sits far above any chain the extension publishes today, and turns an unguarded cycle into a clear, catchable error instead of a crash." [A]
- `chrome-extension/app/bus.js:211` sendToTab comment: "sends to every open tab of the current window" is false; the query asks for the active tab of the current window; say "the tab in front of the current window". [A]
- `chrome-extension/app/bus.js:262` responders comment: "A second registration replaces the first" is false; respond() throws when the topic already has a responder; say "A second registration throws". [A]
- `chrome-extension/app/bus.js:294-295` request comment: "That absence arrives after a wait of five seconds" is false; the vocabulary's request topic rule says the request fails immediately, with no waiting period, and the tests require an immediate callback; say "That absence arrives at once." [A]
- `chrome-extension/app/bus.js:321-322` onMessage comment: "answer undefined at once" is false; the listener returns without calling sendResponse (the test expects no answer); say "return at once without answering". [A]
- `chrome-extension/app/bus.js:338` pointed comment: "so the browser still reports it" uses the retired synonym "report"; say "so the browser still logs it", keeping Chrome's rule the design document points to. [A]
- `chrome-extension/app/bus.js:113-116` subscribe repeats the unknown-topic check and error message of assertKnownTopic; call assertKnownTopic(topic). [A]
- `chrome-extension/app/bus.js:277-280` respond repeats assertRequestFamily's family check and error message; call assertRequestFamily(topic, 'respond'). [A]
- `chrome-extension/app/bus.js:251-257` publish branches between the two carriers that CARRIERS already maps; call CARRIERS[route](topic, payload, opts, null). [A]
- `chrome-extension/app/bus.js:227-233` sendToTab repeats the sendThenAnswer call in its explicit-tabId branch; call deliver(opts.tabId) there. [A]
- `chrome-extension/app/bus.js:146-147` deliverLocally returns early when the subscriber set is empty, which the loop already handles; remove the empty-set check. [A]

## Steps not followed

None.

## Run metadata

Agent: opencode
LLM: DeepSeek V4.1 Flash 1214 (provider deepinfra)
Mode: full
Input: chrome-extension/app/bus.js
Start time (UTC): 2026-12-22T20:32:04Z
Branch: refactor/asx-20261222
Commits:
- `7635bb3d` refactor: correct app/bus.js comments and share bus checks
Reviews:
- Round 1: APPROVE, no findings.
Test suites:
- `node chrome-extension/tests.js`: Passed 6699, Failed 0.
Issue drafts: none.

## Report

chrome-extension/app/bus.js:
Group B findings: none.
Counts: Group A 20, Group B 0, cleanups made 20.
Judgement calls:
- I kept "answer" for a request topic's answer, "menu toggle" for the menu item, and "fault code" for a placement fault's code, because the vocabulary defines each as its canonical term. The text-list script flags those words for other senses.
Review Group B findings: none.
Review Group A findings left unmade: none.
Totals: Group A 20, Group B 0, cleanups made 20.

Remaining files: none.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 6 min · 3.5M tokens · 93% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  441k    89%     0%
find                first  1     4 min  2.1M    95%     0%
review              first  1     1 min  959k    92%     0%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     6 min  3.5M    93%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 135k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  331    5      58k               306k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  331    20 A / 0 B  2.1M  0       959k
```

Findings: A 20, B 0
