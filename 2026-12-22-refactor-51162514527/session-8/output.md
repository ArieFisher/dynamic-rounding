## Findings

- chrome-extension/app/bus.js:15 — "reports it" uses the retired synonym for publish; change to "publishes it". [A]
- chrome-extension/app/bus.js:31 — "from the store" uses the retired synonym for application model; change to "from the application model". [A]
- chrome-extension/app/bus.js:57 — "The panel's requests" uses the retired synonym for sidebar; change to "The sidebar's requests". [A]
- chrome-extension/app/bus.js:76 — "A pillbox" uses the retired short form for table pillbox; change to "A table pillbox". [A]
- chrome-extension/app/bus.js:82-83 — the comment restates the subscribers Map code and duplicates the inline type comment on line 84; delete lines 82-83. [A]
- chrome-extension/app/bus.js:86-87 — the comment restates isKnownTopic's code; delete it. [A]
- chrome-extension/app/bus.js:100-101 — the comment restates encodeMessage's code; delete it. [A]
- chrome-extension/app/bus.js:137-138 — "the newest subscription first" is false: the Set iterates in insertion order, oldest first; change to "oldest subscription first". [A]
- chrome-extension/app/bus.js:140-143 — the meta.tabId paragraph says its reason in too many words; cut it to one sentence with the same reason. [A]
- chrome-extension/app/bus.js:154-158 — the depth-guard comment carries filler ("As a general matter, and for all practical purposes, the cap can be said to sit far above"); cut filler and wrap to the comment width. [A]
- chrome-extension/app/bus.js:208-211 — the comment says otherwise the bus sends to "every open tab of the current window"; the code queries the active tab of the current window and sends to that one; say "the tab in front of the current window". [A]
- chrome-extension/app/bus.js:261-262 — the comment says a second responder registration replaces the first; respond() throws when the topic already has a responder; say "A second registration fails at that moment." [A]
- chrome-extension/app/bus.js:294-296 — the comment says absence arrives after a wait of five seconds; docs/vocabulary.md says a request with no responder fails immediately and bus-tests asserts immediate; remove the five-second sentence, and call the caller "the publisher". [A]
- chrome-extension/app/bus.js:321-322 — the comment says a context with no responder "answer[s] undefined at once"; the code returns without sending an answer (bus-tests: stays silent); say it stays silent so the publisher's callback never waits on a context with no responder. [A]
- chrome-extension/app/bus.js:113-116 — subscribe() repeats assertKnownTopic's unknown-topic check and error message; call assertKnownTopic(topic). [A]
- chrome-extension/app/bus.js:275-280 — respond() repeats assertRequestFamily's request-family check and error message; call assertRequestFamily(topic, 'respond'). [A]
- chrome-extension/app/bus.js:253-257 — publish() branches on route to call each carrier directly, duplicating the CARRIERS map that request() uses; call CARRIERS[route](topic, payload, opts, null). [A]
- chrome-extension/app/bus.js:230-233 — sendToTab repeats deliver's send call for an explicit tabId; call deliver(opts.tabId). [A]
- chrome-extension/app/bus.js:146-147 — deliverLocally checks set.size === 0 after !set; an empty Set's loop does nothing, so drop the redundant check. [A]
- chrome-extension/tests/controller-tests.js:181 — the comment says no topic falls outside "the two families"; the test checks three families; change to "three families". [A]
- chrome-extension/tests/controller-tests.js:204-205 — "seven reports" uses the retired synonym for the content script's state-change topics; change to "seven state-change topics". [A]
- chrome-extension/tests/controller-tests.js:221 — "seven reports" uses the retired synonym; change to "seven state-change topics". [A]
- chrome-extension/tests/pillbox-tests.js:2011-2012 — the comment says content.js keeps a second message listener for requests; content.js registers none and the test expects one listener, the bus's; correct the comment. [A]
- chrome-extension/tests/sidebar-tests.js:583-584 — the comment says content.js keeps a second message listener for requests; content.js registers none and the test expects one listener, the bus's; correct the comment. [A]
- chrome-extension/tests/pillbox-tests.js:1947 — "content.js listeners" names the onMessage listener as content.js's, but the bus registers it; say "content-script listeners". [A]
- chrome-extension/tests/source-checks-tests.js:676-679 — "The content.js onMessage listener" names the wrong file; the bus's listener is registered in the content-script stack; correct the wording. [A]
- chrome-extension/tests/source-checks-tests.js:738 — the test name "content.js onMessage listener was captured" names the wrong file; change to "content script onMessage listener was captured". [A]
- chrome-extension/tests/source-checks-tests.js:682-684 — "The bundle registers one today" uses the retired word bundle; say "The content script registers one today, the bus's". [A]
- chrome-extension/tests/setup.js:13-15 — "the content-script bundle's below" uses the retired word bundle; say "the content script's, below". [A]

## Steps not followed

None.

## Run details

Agent: opencode
LLM: DeepSeek V4.1 Flash 1214 (provider: deepinfra; model: deepseek-ai/DeepSeek-V4.1-Flash-1214)
Mode: full (run label `asx`)
Start time (UTC): 2026-12-22T20:32:03Z
Branch: `refactor/asx-20261222`
Input file: `chrome-extension/app/bus.js`

### Commits

- 72834830f54f785bdce5ec5dbd2edc8330dc6a86 — refactor: correct chrome-extension/app/bus.js comments and share its route and guard checks

### Find subagent result

Group A: 29, Group B: 0, Group A cleanups made: 29, commit: 72834830f54f785bdce5ec5dbd2edc8330dc6a86

### Review

Reviewer verdict: APPROVE
Reviewer findings: none.

### Test suites

- `node chrome-extension/tests.js`: exit 0, Passed: 6699, Failed: 0
- `node scripts/build-sheets.js`: exit 0, generated files unchanged
- `node scripts/comment-pointers.js`: exit 0, wrote `docs/code-reasons.md`, no diff
- `git status --short` after the scripts: clean

### Judgement calls

- Left the word "reports" in the bus meta test names and in the onMessage comment about the browser reporting a thrown failure. In those places it means carries or surfaces, not publishes, so the retired synonym for publish does not apply.
- Left "content-script bundle" in the other test comments that describe the joined content-script source used by the suite, because there it names a test fixture rather than a package object or plugin library. Changed only the two comments where "the bundle" stood for the content script that registers the bus listener.
- Kept the inline `// topic name -> Set<handler>` comment on the subscribers map while cutting the two-line comment above it, because the inline note gives the map's shape in one short line.
- Left the unused `opts` parameter in `sendToExtensionPages` in place so both carriers keep the same call signature.

### Issue drafts

None.

## Report (skill reply)

chrome-extension/app/bus.js

Group B: none.

Group A: 29, Group B: 0; cleanups made: 29.

Judgement calls:
- Left the word "reports" in the bus meta test names and in the onMessage comment about the browser reporting a thrown failure. In those places it means carries or surfaces, not publishes, so the retired synonym for publish does not apply.
- Left "content-script bundle" in the other test comments that describe the joined content-script source used by the suite, because there it names a test fixture rather than a package object or plugin library. Changed only the two comments where "the bundle" stood for the content script that registers the bus listener.
- Kept the inline `// topic name -> Set<handler>` comment on the subscribers map while cutting the two-line comment above it, because the inline note gives the map's shape in one short line.
- Left the unused `opts` parameter in `sendToExtensionPages` in place so both carriers keep the same call signature.

Remaining files: none.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 9 min · 7.0M tokens · 96% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time   Tokens  Cached  Written
orchestrator agent  first  1     1 min  639k    90%     0%
find                first  1     8 min  5.8M    97%     0%
review              first  1     1 min  503k    87%     0%

By pass
Agent  Pass  Runs  Time   Tokens  Cached  Written
first  -     -     9 min  7.0M    96%     0%

Orchestrator agent, first pass, by file (setup before the first file: 5 turns, 281k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  330    5      67k               358k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  330    29 A / 0 B  5.8M  0       503k
```

Findings: A 29, B 0
