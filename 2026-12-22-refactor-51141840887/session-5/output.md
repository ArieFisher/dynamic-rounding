## Findings

- `bus.js:15`, file header, 'state-change' row: "reports it after the change" uses "report", a retired synonym of "publish"; write "publishes it after the change". [A]
- `bus.js:31`, file header: "reads the current value from the store" uses "store", a retired synonym; write "from the application model". [A]
- `bus.js:57`, comment over `request:submitsOn`: "The panel's requests" uses "panel", a retired synonym; write "The sidebar's requests". [A]
- `bus.js:76`, comment over `state:placementFault`: "A pillbox the view drew wrong" uses "pillbox" alone, which is retired, and does not say which view; write "A table pillbox the table pillbox view drew wrong". [A]
- `bus.js:82-84`, comment over `subscribers`: two sentences say what the inline comment `// topic name -> Set<handler>` says on the same line; delete the two sentences and keep the inline comment. [A]
- `bus.js:86-87`, comment over `isKnownTopic`: repeats the function's name and its one line; delete it. [A]
- `bus.js:100-101`, comment over `encodeMessage`: repeats the one-line function; delete it. [A]
- `bus.js:137-138`, comment over `deliverLocally`: "the newest subscription first" is false. Line 149, `for (const handler of Array.from(set))`, runs a Set in insertion order, so the oldest subscription runs first. Correct to "in subscription order". [A]
- `bus.js:140-143`, comment over `deliverLocally`: wordy; cut to "meta.tabId travels beside the payload, never inside it, so no handler can mistake it for data the publisher supplied." `bus-tests.js:269-270` points here for this reason, so keep it. [A]
- `bus.js:154-158`, comment over `MAX_PUBLISH_DEPTH`: "As a general matter, and for all practical purposes, the cap can be said to sit" is filler; cut to "The cap sits far above any chain the extension publishes today, and turns an unguarded cycle into a clear, catchable error instead of a crash." [A]
- `bus.js:177-178`, comment over `sendThenAnswer`: "One Chrome send" and "receives the responder's answer" are false for one caller. Line 234 passes `chrome.tabs.query`, which sends nothing and hands back tabs. Write "One Chrome call" and say that onAnswer receives what Chrome hands back, or undefined when nothing answered or the call threw. [A]
- `bus.js:210-211`, comment over `sendToTab`: "Otherwise the bus sends to every open tab of the current window" is false. Line 234 queries `{ active: true, currentWindow: true }` and line 236 sends to `tabs[0].id` alone. Correct to "Otherwise the bus sends to the tab in front of the current window". [A]
- `bus.js:261-262`, comment over `responders`: "A second registration replaces the first" is false. Lines 281-283 throw `already has a responder`, and the responder row in `docs/vocabulary.md` says a second registration fails. Correct to "A second registration throws, so two answers never race." [A]
- `bus.js:294-295`, comment over `request`: "That absence arrives after a wait of five seconds" is false. The file holds no timer: lines 194, 220, 237, and 301 call back with undefined at once, and the request topic row in `docs/vocabulary.md` says "with no waiting period". Correct to "That absence arrives at once, with no waiting period." [A]
- `bus.js:321-322`, comment in the onMessage listener: "answer undefined at once" is false. Line 323 is `if (!responder) return;`, which never calls `sendResponse`, and the test at `bus-tests.js:338` expects no answer. Correct to: no responder in THIS context, so stay silent, because an answer from here could reach the publisher ahead of the answer from the context that holds the responder. `bus-tests.js:334-335` points here for the reason. [A]
- `tests/bus-tests.js:608`, comment over `noContextPublishesWhatItSubscribes`: "request() sends only to a tab" is false. `CARRIERS` at `bus.js:241` also sends a request to the extension's pages (`request:submitsOn`, `request:submitCapture`). Correct to "request() sends only on its topic's carrier, never to its own context's subscribers". [A]
- `tests/controller-tests.js:180-183`, comment over `KNOWN_FAMILIES`: "no topic falls outside the two families" is false, and the next sentence adds "The third family". The list on the line under it holds three. Correct to "the three families" and drop the separate sentence on the third, which the `bus.js` header holds. [A]
- `tests/controller-tests.js:204`, `:213`, and `:221`, comments on the topic lists: "Every moved topic" describes a past change, not the list, which holds cross-context topics; "seven reports" uses the retired synonym of "publish". Write "Cross-context topics" and "seven state-change topics". [A]
- `tests/controller-tests.js:253-254`, comment over the unknown-topic test: "the registry stays authoritative" is false. The registry is the application model's list of tables; the test reads `DR_BUS.TOPICS`. Write "the topic list". [A]
- `bus.js:114-116`, `subscribe`: repeats the body of `assertKnownTopic` (lines 92-96), with the same error text; call `assertKnownTopic(topic)`. [A]
- `bus.js:120-121`, `unsubscribe` in `subscribe`: `if (set)` never fails, because line 117 creates the set and nothing deletes a key from `subscribers`; use `subscribers.get(topic).delete(handler)`. [A]
- `bus.js:147`, `deliverLocally`: `if (set.size === 0) return;` never changes the result, because the loop under it does nothing on an empty set; delete it. [A]
- `bus.js:203-206`, `hasTabCarrier`: its one caller needs only `chrome.tabs`. Chrome supplies `sendMessage` and `query` whenever it supplies `chrome.tabs`, and every test stub with `tabs` holds both. Replace the function with `if (!chrome.tabs)` in `sendToTab`. [A]
- `bus.js:230-233`, `sendToTab`: the explicit tab ID branch repeats the body of the `deliver` helper three lines above it; call `deliver(opts.tabId)`. [A]
- `bus.js:253-257`, `publish`: the if/else on the route repeats the choice the `CARRIERS` table holds and `request` reads at line 303; call `CARRIERS[route](topic, payload, opts, null)`. [A]
- `bus.js:277-280`, `respond`: repeats the body of `assertRequestFamily` (lines 268-273), with the same error text; call `assertRequestFamily(topic, 'respond')`. [A]
- `bus.js:309-310`, onMessage guard: the checks on `chrome.runtime.onMessage` and on the type of `addListener` cover no case that occurs. Chrome supplies both with `chrome.runtime` in all three contexts, and every test stub with `runtime` holds both. Keep `typeof chrome !== 'undefined' && chrome.runtime`. [A]

## Steps not followed

- Section 3, "Give it nothing from a findings file": the review subagent disclosed that one of its searches over `docs/` printed five lines of the findings file, although its prompt told it not to read `docs/private/`. It did not open the file. The check subagent's prompt then excluded that folder from every search.
- "Orchestrator agent", no chat output except a requested progress note: the orchestrator agent sent two one-line notes that nothing had requested, one before the check's fix and one after a blocked command. A third note answered a request for a status update.

## Run

- Agent: Claude Code. LLM: Opus 5.6 (`claude-opus-5-6`), high effort, for the orchestrator agent and all four subagents (basis: session transcripts).
- Mode: `full`. Branch: `refactor/asx-20261222`, local only. Nothing was pushed, and no pull request or issue was opened.

### Commits

- `19bd0c8b1f11779eaf623ad29e4974f89aeca685` refactor: tidy the event bus in chrome-extension/app/bus.js
- `4e9911426889f5c86c178cdef5efa2d741792454` refactor: correct the worker harness comment on tab sends

### Reviews

- **Review, round 1: APPROVE.** No defects in the branch, no defects on main, no Group B findings. One Group A finding, marked as one that can stay: `chrome-extension/tests/controller-tests.js:214`, trivial. The constant `WORKER_TOPICS` also holds topics of the content script and the sidebar, so a name such as `CROSS_CONTEXT_TOPICS` would match the comment above it. Left unmade. No follow-up commit came from this review, so no second round ran.
- **Check, one round.** The check gives no verdict. One Group A finding, not marked as one that can stay: `chrome-extension/tests/helpers.js:4015-4017`. The comment above `loadBackground` said a tab send with no query interface throws. That became false when the branch removed `hasTabCarrier`: a send that names its tab no longer reads `query`. Fixed in `4e991142`. No other findings.

### Test suites

Every suite passed after the last change:

- `node scripts/build-sheets.js --check`: clean
- `node js/tests.js`: 916 passed, 0 failed
- `node js/doc-tests.js`: 92 passed, 0 failed
- `node chrome-extension/tests.js`: 6,699 passed, 0 failed
- `node claude-code-plugin/tests.js`: 140 passed, 0 failed
- `node scripts/comment-pointers.js --check`: 66 pointers to 41 comments passed

The action subagent also ran the Sheets build, the extension suite, and the comment pointer check after each cleanup. The Python suite, the test page check, and the plugin engine test did not run: the branch changes no file they cover, except that the test page check loads the extension with the changed bus.

### Issue drafts

None. No review found a defect on main.

### Other notes

- The repository's command guard blocked one command of the orchestrator agent, because its last part listed environment variables to read an effort setting. Nothing ran. The command ran again without that part.

## Final reply

### `chrome-extension/app/bus.js`

- Group B: none.
- Counts: Group A 27, Group B 0. Cleanups made: 27.
- Judgement call: two test comments that counted "seven reports" now say "seven state-change topics for the sidebar". The added words keep the count true, because the content script publishes an eighth one, the placement fault, for the service worker.
- Judgement call: the comment over the test list of routes now says "Cross-context topics", not "Every cross-context topic", because the list leaves out three of them.
- Reverted cleanups: none.
- Left unmade, from the review: a test constant's name mentions only the service worker, although its list also holds topics of the content script and the sidebar. Reason: the reviewer marked it as one that can stay.

Totals: 1 file, Group A 27, Group B 0, 27 cleanups made, 0 reverted. The check added one comment correction, and the review added one finding left unmade; neither is in the count of 27.

Remaining files for the next run: none.

### Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 12 min · 3.8M tokens · 82% cached · 17% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  243k    96%     2%
find                first  1     2 min   915k    84%     15%
action              first  1     7 min   829k    73%     26%
review              first  1     1 min   587k    80%     19%
check               first  1     1 min   827k    80%     19%
orchestrator agent  fixes  1     1 min   365k    96%     3%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     12 min  3.4M    81%     18%
fixes  -     -     1 min   365k    96%     3%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 79k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  325    2      79k               164k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  325    27 A / 0 B  915k  829k    587k
```

Findings: A 27, B 0
