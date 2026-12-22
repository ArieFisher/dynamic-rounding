## Findings

chrome-extension/app/bus.js:31: "reads the current value from the store" uses the retired synonym "store" for the application model; write "application model". [A]
chrome-extension/app/bus.js:57: "The panel's requests" uses the retired synonym "panel" for the sidebar; write "The sidebar's requests". [A]
chrome-extension/app/bus.js:76: "A pillbox" uses the retired synonym "pillbox" alone; write "A table pillbox". [A]
chrome-extension/app/bus.js:77: "the table's index in the registry" differs from the vocabulary term "place in the registry" (placement fault row); write "place". [A]
chrome-extension/app/bus.js:82-84: the comment restates the `subscribers` Map declaration, and the inline `// topic name -> Set<handler>` already gives its shape; delete the three-line prose comment. [A]
chrome-extension/app/bus.js:86-87: the comment restates `isKnownTopic`'s clear name and body; delete it. [A]
chrome-extension/app/bus.js:100-101: the comment restates `encodeMessage`'s clear name and body in extra words; delete it. [A]
chrome-extension/app/bus.js:113-116: `subscribe` repeats `assertKnownTopic`'s check and error verbatim; call `assertKnownTopic(topic)`. [A]
chrome-extension/app/bus.js:119-122: `if (set)` in `unsubscribe` is always true because the map entry is never removed; call `subscribers.get(topic).delete(handler)` directly. [A]
chrome-extension/app/bus.js:137-138: the comment says handlers run newest subscription first, but `Array.from(set)` iterates the Set in insertion order, oldest subscription first; correct the order statement. [A]
chrome-extension/app/bus.js:140-143: the `meta.tabId` comment says "It is important to keep in mind at this point ... and the reason for this being the case is that" in extra words; cut to the fact and reason, keeping that meta.tabId travels beside the payload so no handler mistakes it for publisher data. [A]
chrome-extension/app/bus.js:147: `if (set.size === 0) return;` never changes the result, because the loop over the empty Set does nothing; remove the check. [A]
chrome-extension/app/bus.js:154-158: the depth-guard comment's "As a general matter, and for all practical purposes, the cap can be said to sit" uses more words than its content needs; tighten while keeping that the cap is far above current chains and turns an unguarded cycle into a catchable error. [A]
chrome-extension/app/bus.js:210: the comment says a tab-routed send without a tab ID sends "to every open tab of the current window", but the query `{ active: true, currentWindow: true }` and `tabs[0]` send to the tab in front alone; correct the statement. [A]
chrome-extension/app/bus.js:214-218: the no-`chrome.tabs` comment says "a silent miss, a message sent that no context receives, with no error and no log row" in redundant words; tighten and keep that a request answers undefined while a one-way publish throws because returning quietly would leave a silent miss. [A]
chrome-extension/app/bus.js:230-233: the explicit `tabId` branch repeats the `sendThenAnswer` send in `deliver`; call `deliver(opts.tabId)`. [A]
chrome-extension/app/bus.js:253-257: `publish` branches on the two routes that `CARRIERS` already maps; call `CARRIERS[route](topic, payload, opts, null)`. [A]
chrome-extension/app/bus.js:261-262: the comment says a second responder registration replaces the first, but `respond` throws when `responders.has(topic)` and the vocabulary says a second registration fails; correct the comment. [A]
chrome-extension/app/bus.js:277-280: `respond` repeats `assertRequestFamily`'s check and error verbatim; call `assertRequestFamily(topic, 'respond')`. [A]
chrome-extension/app/bus.js:287-290: the comment says a request "addresses exactly one context, the one that holds the topic's responder", but the extension-pages carrier broadcasts to every extension page and only one answers (`busRequestOnTheExtensionPagesRoute` asserts the broadcast); reword to say the answer comes from one responder. [A]
chrome-extension/app/bus.js:294-295: the comment says an unanswered request's absence "arrives after a wait of five seconds", contradicting the vocabulary rule that a request with no responder fails immediately with no waiting period and the test comment "immediately"; remove the five-second claim. [A]
chrome-extension/tests/bus-tests.js:608: the comment says "request() sends only to a tab, never to its own context", but request topics also use the extension-pages route; say request() never delivers to same-context subscribers. [A]
chrome-extension/tests/controller-tests.js:180-181: the comment says "no topic falls outside the two families", but `KNOWN_FAMILIES` holds three and the next comment names the third; write "three families". [A]
chrome-extension/tests/controller-tests.js:253-254: "so the registry stays authoritative" uses "registry" for the topic list, while the vocabulary reserves registry for the application model's table list; write "topic list". [A]

## Steps not followed

None.

## Agent and LLM

- Agent: opencode
- LLM: DeepSeek V4.1 Flash 1214 (provider deepinfra)

## Commits

- c3a6f447f31934d149d4723b736e3fc15c0991f7 refactor: tighten bus comments and reuse its own checks
- 8cec9af96d53aa946861590a9a8e220314c2cd2a refactor: correct bus request test name and comment

## Reviews

- Review chrome-extension/app/bus.js (round 1, commit c3a6f447f31934d149d4723b736e3fc15c0991f7): APPROVE. No defects, Group A findings, or Group B findings. Tests: `node chrome-extension/tests.js` passed (6699 passed, 0 failed); `bash scripts/check-vocab.sh --range main HEAD` passed; `node scripts/comment-pointers.js --check` passed (66 pointers to 41 comments).
- Check subagent (branch `refactor/asx-20261222`): two Group A findings, both marked cannot stay as they are, both fixed in commit 8cec9af96d53aa946861590a9a8e220314c2cd2a:
  - `chrome-extension/tests/bus-tests.js:470` — comment still said a request addresses the one context that holds its responder, contradicting the corrected bus request comment and the extension-pages route; reworded.
  - `chrome-extension/tests/bus-tests.js:326` — test function name `busRequestDeliversToOneContextOnly` repeated the one-context claim; renamed to `busRequestSkipsSameContextSubscribers`.
- Review chrome-extension/app/bus.js (round 2, follow-up commit 8cec9af96d53aa946861590a9a8e220314c2cd2a): APPROVE. No defects, Group A findings, or Group B findings. Tests: `node chrome-extension/tests.js` passed (6699 passed, 0 failed); `bash scripts/check-vocab.sh --range main HEAD` passed; `node scripts/comment-pointers.js --check` passed (66 pointers to 41 comments).

## Test suites run

- `node scripts/build-sheets.js` — ran after the check fixes; rewrote `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js` with no tracked changes.
- `node chrome-extension/tests.js` — Passed: 6699, Failed: 0 (run by the orchestrator after the check fixes, and by both review rounds).
- `bash scripts/check-vocab.sh --range main HEAD` — passed.
- `node scripts/comment-pointers.js --check` — passed (66 pointers to 41 comments).

## Issue drafts

None.

## Final report

No Group B findings.

chrome-extension/app/bus.js: the find subagent returned 24 Group A findings and 0 Group B findings. The run made 26 Group A cleanups: 24 from the find pass and 2 from the check pass. No judgement calls or reverted cleanups.
Totals: 1 file, 24 Group A findings, 0 Group B findings, 26 Group A cleanups made.

Remaining files: none.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 19 min · 14.7M tokens · 97% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  674k    93%     0%
find                first  1     5 min  2.5M    94%     0%
action              first  1     9 min  8.8M    99%     0%
review              first  1     1 min  352k    81%     0%
check               first  1     3 min  1.7M    94%     0%
orchestrator agent  fixes  1     1 min  634k    99%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     18 min  14.0M   97%     0%
fixes  -     -     1 min   634k    99%     0%

Orchestrator agent, first pass, by file (setup before the first file: 3 turns, 134k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  326    8      49k               423k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  326    24 A / 0 B  2.5M  8.8M    352k
```

Findings: A 24, B 0
