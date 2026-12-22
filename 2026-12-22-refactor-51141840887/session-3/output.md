## Findings

- `chrome-extension/app/bus.js:15`, header: "reports it after the change" uses "report", a retired synonym of "publish"; write "publishes it after the change". [A]
- `chrome-extension/app/bus.js:31`, header: "reads the current value from the store" uses "store", a retired synonym; write "from the application model". [A]
- `chrome-extension/app/bus.js:57`, comment in `TOPICS`: "The panel's requests to the service worker" uses "panel", a retired synonym; write "The sidebar's requests". [A]
- `chrome-extension/app/bus.js:76`, comment in `TOPICS`: "A pillbox the view drew wrong" uses "pillbox" alone, a retired synonym; write "A table pillbox that fails a placement check", and keep the payload fields and the feedback mode 2 sentence. [A]
- `chrome-extension/tests/controller-tests.js:187`, `:204`, `:221`, `:261`, `chrome-extension/tests/bus-tests.js:574`-`:591`, and `chrome-extension/tests/source-checks-tests.js:1784`-`:1800`: true comments and test names say "reports" for what the content script publishes, "registered" for a topic on the topic list, and "the worker" for the service worker. The change edits tests beyond a rename or a false-text correction, so it needs a decision; recommend making it. [B]
- `chrome-extension/app/bus.js:137`, `deliverLocally`: "the newest subscription first" is false. `for (const handler of Array.from(set))` runs a Set in insertion order, so the oldest subscription runs first. [A]
- `chrome-extension/app/bus.js:210`, `sendToTab`: "Otherwise the bus sends to every open tab of the current window" is false. The code queries `{ active: true, currentWindow: true }` and sends to `tabs[0]` alone, the tab in front of the current window. [A]
- `chrome-extension/app/bus.js:261`, `responders`: "A second registration replaces the first" is false. `respond` runs `if (responders.has(topic)) { throw new Error(... 'already has a responder') }`. Write that a second registration throws, so two answers never race. [A]
- `chrome-extension/app/bus.js:294`, `request`: "That absence arrives after a wait of five seconds" is false. The file holds no timer: `sendThenAnswer` passes undefined on as soon as Chrome calls back or the send throws, and the request topic row in `docs/vocabulary.md` says "with no waiting period". Write that it arrives at once. [A]
- `chrome-extension/app/bus.js:321`, message listener: "answer undefined at once" is false. The code is `if (!responder) return;`, which never calls `sendResponse`, and `bus-tests.js` tests that no answer goes out. Write that this context sends no answer, so it never answers in place of the context that holds the responder. [A]
- `chrome-extension/app/bus.js:82`, `subscribers`: the two-line comment repeats the trailing `// topic name -> Set<handler>`; delete the two lines and keep the trailing comment. [A]
- `chrome-extension/app/bus.js:86`, `isKnownTopic`: the comment repeats the function's name and its one line; delete it. [A]
- `chrome-extension/app/bus.js:100`, `encodeMessage`: the comment repeats the code; delete it. [A]
- `chrome-extension/app/bus.js:140`, `deliverLocally`: wordy ("It is important to keep in mind at this point that ... the reason for this being the case"). Cut to: meta.tabId travels beside the payload, never inside it, so no handler can mistake it for data the publisher supplied. `bus-tests.js` points here for that reason, so keep the reason. [A]
- `chrome-extension/app/bus.js:154`, `MAX_PUBLISH_DEPTH`: wordy ("As a general matter, and for all practical purposes, the cap can be said to sit"). Cut to: the cap sits far above any chain the extension publishes today, and turns an unguarded cycle into a clear, catchable error instead of a crash. [A]
- `chrome-extension/tests/controller-tests.js:181`, comment: "no topic falls outside the two families" is false; the code under it is `KNOWN_FAMILIES = ['intent', 'state-change', 'request']`. Write "the three families" and keep the meaning of the "third family" sentence only if it still adds something. [A]
- `chrome-extension/tests/controller-tests.js:213`, comment and `WORKER_TOPICS`: "Every moved topic" and the constant's name are false. The table holds the content script's topics for the sidebar beside the service worker's, and it leaves out `state:placementFault`, `request:applySettings`, and `request:activeTable`. Name the constant for cross-context topics and drop "Every moved topic". [A]
- `chrome-extension/tests/controller-tests.js:254`, comment: "so the registry stays authoritative" is false by the vocabulary, where the registry is the application model's list of tables; write "the topic list". [A]
- `chrome-extension/tests/bus-tests.js:608`, comment above `noContextPublishesWhatItSubscribes`: "request() sends only to a tab" is false; `request:submitsOn` and `request:submitCapture` carry `ROUTE_EXTENSION_PAGES`. Write that request() sends on its topic's carrier alone, never to its own context's subscribers. [A]
- `chrome-extension/app/bus.js:114`, `subscribe`: the inline unknown-topic check and error are the same as `assertKnownTopic`; call `assertKnownTopic(topic)`. [A]
- `chrome-extension/app/bus.js:277`, `respond`: the inline family check builds the same error as `assertRequestFamily`; call `assertRequestFamily(topic, 'respond')`. [A]
- `chrome-extension/app/bus.js:253`, `publish`: the if/else that picks a carrier repeats the `CARRIERS` lookup `request` uses; call `CARRIERS[route](topic, payload, opts, null)`. [A]
- `chrome-extension/app/bus.js:231`, `sendToTab`: the explicit-tab branch repeats the body of `deliver`; call `deliver(opts.tabId)`. [A]
- `chrome-extension/app/bus.js:147`, `deliverLocally`: the early return on an empty set never changes the result, because the loop over an empty set runs nothing; delete it. [A]
- `chrome-extension/app/bus.js:121`, `unsubscribe`: the check that the topic's set exists is always true, because `subscribe` creates the set and nothing removes one from `subscribers`; reduce the body to `subscribers.get(topic).delete(handler)`. [A]
- `chrome-extension/app/bus.js:203`, `hasTabCarrier`: the two `typeof` checks cover a case that does not occur, because an extension page and the service worker hold the whole `chrome.tabs` interface, a content script holds none of it, and every test stub follows suit. Replace the one-caller function with `if (!chrome.tabs)` in `sendToTab`, and correct the comment above `loadBackground` in `chrome-extension/tests/helpers.js:4014`, which says a tab-routed send with no query interface throws. [A]
- `chrome-extension/app/bus.js:309`: the guard around the message listener is always true, because all three contexts and every test stub that loads the bus hold `chrome.runtime.onMessage.addListener`; register the listener with no guard. Keep the `chrome.runtime` checks in `publish` and `request`, which run later in a page's life. [A]
- `chrome-extension/app/bus.js:234`, `sendToTab`: the fallback to the tab in front. Every caller of a tab topic already passes a tab ID, so the fallback runs only while the sidebar holds no bound tab, and it can then reach a tab the sidebar is not bound to. Removing it would answer undefined instead (the unbound state), and it changes behavior the bus tests assert. Recommend removing it. [B]

## Steps not followed

None.

## Report

### `chrome-extension/app/bus.js`

Decisions for the product manager (Group B, from the find subagent):

1. **Test wording.** Some comments and test names in the extension's tests are true but use words the vocabulary retires or uses otherwise: "reports" for what the content script publishes, "registered" for a topic on the topic list, and "the worker" for the service worker. Changing them edits tests beyond what the rules allow without a decision. Recommendation: make the change.
2. **Fallback to the tab in front.** When a message for one tab names no tab, the event bus sends it to the tab in front. Every caller already names its tab, so the fallback runs only while the sidebar holds no bound tab, and the message can then reach a tab the sidebar is not bound to. Removing the fallback would answer with nothing, which the sidebar shows as its unbound state. The trade-off: it changes behavior the event bus tests assert. Recommendation: remove it.

Find subagent: 26 Group A, 2 Group B. Group A cleanups made: 25.

Judgement calls and reverted cleanups:

- Reverted: the removal of the guard around the event bus's message listener. The guard is not always true. An existing test loads all the content scripts with no Chrome interface present and expects no error, and that test fails without the guard.
- In the controller tests, the sentence that explained the request family is deleted, not reworded, because the comment that opens the event bus file already explains all three families.
- In the test stand-in for the service worker's Chrome interface, the tab lookup stays, although the event bus no longer checks that the lookup exists. Only the comment that gave the old reason changed, because removing the lookup would edit a test beyond a comment correction.

Group B findings from the review and the check: none.

Group A findings from the review and the check left unmade:

- Review: two comments in `chrome-extension/tests/controller-tests.js` say "The content script's seven reports", where the vocabulary says "publishes". Reason: the reviewer marked the lines as ones that can stay. The first decision above covers the same wording.
- Check: the "cross-context topic" row in `docs/vocabulary.md` says the event bus delivers such a topic to the publishing context's own subscribers first, which is false for a request topic. Reason: the check marked the lines as ones that can stay.

Group A findings from the check that were made: 3, all test text that said the content script registers a message listener of its own, when the event bus registers the only one (`chrome-extension/tests/pillbox-tests.js`, `chrome-extension/tests/sidebar-tests.js`, `chrome-extension/tests/source-checks-tests.js`).

Totals: 1 file, 26 Group A and 2 Group B findings from the find subagent, 25 Group A cleanups made, 1 reverted; 5 more Group A findings from the review and the check, 3 made and 2 left.

Remaining files for the next run: none.

## Agent and LLM

Claude Code, on Claude Opus 5.6 (`claude-opus-5-6`). The find, action, review, and check subagents ran on the same LLM, as their transcripts show.

## Commits

Branch `refactor/asx-20261222`, not pushed:

- `d12b02d43ca5fa0fa2c6c9ba3b7b41b5d5caa1d3` refactor: clean up chrome-extension/app/bus.js
- `15112849fd79cdbc9f88ce66e6d3652920557c7c` refactor: correct test text on the bus's message listener

## Reviews

- **Review subagent, `chrome-extension/app/bus.js`, round 1: APPROVE.** One finding: Group A, trivial, marked as one whose lines can stay (the "seven reports" comments above). It led to no follow-up commit, so there was no second round.
- **Check subagent, whole branch, one round.** No defect in the branch's own changes, no defect on main, no Group B finding. Four Group A findings: the three made and the vocabulary row left, all listed in the report.

## Test suites

Run after the last fix, before its commit, on the committed content:

- Extension (`node chrome-extension/tests.js`): 6,699 passed, 0 failed. It also ran after each of the 26 Group A cleanups the action subagent tried and each of the 3 check fixes; only the reverted cleanup failed it.
- Sheets (`node js/tests.js`): 916 passed, 0 failed.
- Doc examples (`node js/doc-tests.js`): 92 passed, 0 failed.
- Plugin (`node claude-code-plugin/tests.js`): 140 passed, 0 failed.
- Sheets build check (`node scripts/build-sheets.js --check`): passed.
- Comment pointers (`node scripts/comment-pointers.js`): passed, and changed no file.

Not run: the Python suite, the plugin engine test, and the test page check. The branch changes no Python, plugin, or test page file.

## Issue drafts

None. No review or check found a defect on main.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 12 min · 4.3M tokens · 86% cached · 13% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  246k    96%     3%
find                first  1     2 min   1.3M    87%     12%
action              first  1     7 min   1.2M    87%     11%
review              first  1     1 min   347k    71%     28%
check               first  1     1 min   841k    81%     17%
orchestrator agent  fixes  1     <1 min  393k    95%     4%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     11 min  3.9M    85%     14%
fixes  -     -     <1 min  393k    95%     4%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 80k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  325    2      80k               166k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  325    26 A / 2 B  1.3M  1.2M    347k
```

Findings: A 26, B 2
