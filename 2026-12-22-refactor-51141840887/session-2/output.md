## Findings

- `bus.js:15`, header, 'state-change' family: "The component that made or detected the change reports it" uses "report", a retired synonym of "publish". Write "publishes it after the change". [A]
- `bus.js:31`, header: "reads the current value from the store" uses "store", a retired synonym of "application model". [A]
- `bus.js:57`, comment over `request:submitsOn`: "The panel's requests" uses "panel", a retired synonym of "sidebar". [A]
- `bus.js:76`, comment over `state:placementFault`: "A pillbox the view drew wrong" uses "pillbox" alone, which is retired. Write "table pillbox" and "the table pillbox view". [A]
- `bus.js:134`, comment over `deliverLocally`: "Same-context recipients" names what the code (`subscribers`) and the rest of the file call subscribers. Write "Same-context subscribers". [A]
- `bus.js:216` and `bus.js:296`: "requester" names what the header (line 17), line 322, and the request topic row in `docs/vocabulary.md` call the publisher. Use "publisher" in both. [A]
- `bus.js:137-138`, over `deliverLocally`: "every handler runs, the newest subscription first" is false. `for (const handler of Array.from(set))` walks a `Set` in insertion order, so the oldest subscription runs first (checked by running two subscribers). Write "in subscription order". [A]
- `bus.js:210-211`, over `sendToTab`: "Otherwise the bus sends to every open tab of the current window" is false. The code queries `{ active: true, currentWindow: true }` and sends to `tabs[0]` alone. Write that it sends to the tab in front of the current window. [A]
- `bus.js:261-262`, over `responders`: "A second registration replaces the first" is false. `respond()` runs `if (responders.has(topic)) { throw new Error(... already has a responder) }`, and the responder row in `docs/vocabulary.md` says a second registration fails. Write that it throws, so two answers never race. [A]
- `bus.js:294-295`, over `request`: "That absence arrives after a wait of five seconds" is false. No timer exists in the file; `callback(undefined)` and `sendThenAnswer` answer with no wait, and the request topic row in `docs/vocabulary.md` says the request fails immediately. Write that the absence arrives at once, with no waiting period. [A]
- `bus.js:321-322`, in the `onMessage` listener: "answer undefined at once, so the publisher's callback never waits" is false. The code is `if (!responder) return;`, with no `sendResponse` call, and the test "an arriving request with no local responder sends no answer" asserts it. Write that this context stays silent, so the context that holds the responder can answer. `tests/bus-tests.js` points here for the reason. [A]
- `bus.js:82-84`: the two-line comment over `subscribers` repeats the trailing `// topic name -> Set<handler>`. Delete the two lines and keep the trailing comment. [A]
- `bus.js:86-87`: the comment over `isKnownTopic` repeats the function's name and its one line. Delete it. [A]
- `bus.js:100-101`: the comment over `encodeMessage` repeats the code. Delete it. [A]
- `bus.js:140-143`, over `deliverLocally`: wordy. Cut to "meta.tabId travels beside the payload, never inside it, so no handler can mistake it for data the publisher supplied." `tests/bus-tests.js` points here for the reason, so keep the reason. [A]
- `bus.js:154-158`, over `MAX_PUBLISH_DEPTH`: "As a general matter, and for all practical purposes, the cap can be said to sit" is filler. Cut to "The cap sits far above any chain the extension publishes today, and turns an unguarded cycle into a clear, catchable error instead of a crash." [A]
- `bus.js:33-36`, header: the places the service worker and the sidebar page load the file repeat `background.js:3` and `sidebar.html:471`. Keep only the constraint: all three contexts load this file, and the content script loads it before `app/model.js`, which publishes through the bus. [A]
- `tests/bus-tests.js:608`, comment over `noContextPublishesWhatItSubscribes`: "request() sends only to a tab" is false. `TOPICS` gives `request:submitsOn` and `request:submitCapture` the route `ROUTE_EXTENSION_PAGES`, and `request()` sends through `CARRIERS[TOPICS[topic].route]`. Write that request() sends on its topic's carrier alone, never to its own context's subscribers. [A]
- `tests/controller-tests.js:180-183`: "no topic falls outside the two families" is false, since `KNOWN_FAMILIES` two lines below holds three. Write "three families"; the "third family" sentence that follows then repeats the family's definition in `bus.js` and can go. [A]
- `tests/controller-tests.js:253-254`: "so the registry stays authoritative" is false as `docs/vocabulary.md` defines registry (the application model's list of tables). The code tests the bus's topic list. Write "topic list", and drop "rather than aspirational". [A]
- `bus.js:114-116`, `subscribe`: repeats the body of `assertKnownTopic` word for word. Call `assertKnownTopic(topic)`. [A]
- `bus.js:277-280`, `respond`: repeats `assertRequestFamily` with the verb written in. Call `assertRequestFamily(topic, 'respond')`; the error text is identical. [A]
- `bus.js:253-257`, `publish`: the `if`/`else` over the route repeats the `CARRIERS` table that `request` uses. Call `CARRIERS[route](topic, payload, opts, null)`. [A]
- `bus.js:227-232`, `sendToTab`: the explicit-tab branch repeats the body of `deliver`, defined just above it. Call `deliver(opts.tabId)`. [A]
- `bus.js:147`, `deliverLocally`: `if (set.size === 0) return;` never changes the result, because the loop over an empty set does nothing. Delete it. [A]
- `bus.js:120-121`, `unsubscribe`: `if (set)` is always true, because `subscribe` creates the topic's set and nothing deletes a key from `subscribers`. Drop the condition. [A]
- `bus.js:203-206`, `hasTabCarrier`: a one-caller wrapper that tests two functions Chrome always supplies with `chrome.tabs`. Replace it with `!chrome.tabs` in `sendToTab`, whose comment already states that case, and correct the comment in `tests/helpers.js` (over `loadBackground`) that says a send with no query interface throws. [A]
- `bus.js:234-238`, `sendToTab`: the tab-in-front lookup now serves only a sidebar that has no bound tab ID yet, or none at all; every service worker call passes a tab ID. Decision: keep it, or answer such a request with undefined, so a sidebar never reaches a tab it is not bound to. Removing it deletes a code path but changes what a very early sidebar action does. Recommend removing it. [B]
- `bus.js:324-329`, `onMessage` listener: the depth guard around a responder counts nested calls, but a request always goes out through Chrome and comes back as a separate message, so a responder-to-responder cycle should not nest on a real page (inferred from the code, not checked in Chrome). Only the test's stub nests it, and a publish inside a responder has its own guard. Decision: remove this guard and its test, or keep it as a precaution. Recommend removing it after a check in Chrome. [B]
- `tests/controller-tests.js:213-251`: the family and route checks sit in one case table named `WORKER_TOPICS` (most rows are not the service worker's) plus four separate assertions, and `request:activeTable` and `state:placementFault` have no row. The comments also use "reports" for published topics and "Every moved topic", which narrates a past change. One case table with a row per topic would cover all of it. A test edit beyond a rename or a false-text fix needs a decision. Recommend merging. [B]
- `tests/bus-tests.js:523-560`, `settingsApplyUsesRequestPath`: its last two cases (an unanswered apply, an answered apply) repeat the "a tab send that throws answers undefined" row of `busRequestAbsentResponder` and the first case of `busRequestReplyRoundTrip`. Decision: delete the two repeats. Recommend deleting. [B]
- `tests/bus-tests.js:574-591`: test names say "the worker" where the vocabulary term is "service worker". The names are not false, so the edit falls outside the allowed test edits. Recommend the rename. [B]

## Steps not followed

- Section 3, "by the rules section 2 sets for a cleanup": I made the check's five Group A cleanups together, then ran the Sheets build and the suites once for all five, not after each cleanup. Reason: all five change comment text or one test name, and section 4 names one build and suite run before its one commit.

## Agent and LLM

Claude Code, on Claude Opus 5.6 (`claude-opus-5-6`). The find, action, review, and check subagents ran as the general-purpose type on the same LLM, with no model and no effort passed. Mode: `full`. Branch: `refactor/asx-20261222`, from main at `9985950e`. The branch was not pushed and no pull request was opened, as the benchmark's rules say.

## Report

### chrome-extension/app/bus.js

Group B, decisions for the product manager:

- `bus.js:234-238`, `sendToTab`: the tab-in-front lookup now serves only a sidebar that has no bound tab ID yet, or none at all; every service worker call passes a tab ID. Decision: keep it, or answer such a request with undefined, so a sidebar never reaches a tab it is not bound to. Removing it deletes a code path but changes what a very early sidebar action does. Recommend removing it. [B]
- `bus.js:324-329`, `onMessage` listener: the depth guard around a responder counts nested calls, but a request always goes out through Chrome and comes back as a separate message, so a responder-to-responder cycle should not nest on a real page (inferred from the code, not checked in Chrome). Only the test's stub nests it, and a publish inside a responder has its own guard. Decision: remove this guard and its test, or keep it as a precaution. Recommend removing it after a check in Chrome. [B]
- `tests/controller-tests.js:213-251`: the family and route checks sit in one case table named `WORKER_TOPICS` (most rows are not the service worker's) plus four separate assertions, and `request:activeTable` and `state:placementFault` have no row. The comments also use "reports" for published topics and "Every moved topic", which narrates a past change. One case table with a row per topic would cover all of it. A test edit beyond a rename or a false-text fix needs a decision. Recommend merging. [B]
- `tests/bus-tests.js:523-560`, `settingsApplyUsesRequestPath`: its last two cases (an unanswered apply, an answered apply) repeat the "a tab send that throws answers undefined" row of `busRequestAbsentResponder` and the first case of `busRequestReplyRoundTrip`. Decision: delete the two repeats. Recommend deleting. [B]
- `tests/bus-tests.js:574-591`: test names say "the worker" where the vocabulary term is "service worker". The names are not false, so the edit falls outside the allowed test edits. Recommend the rename. [B]

Find returned 27 Group A and 5 Group B. The run made all 27 Group A cleanups, then 5 more that the check returned.

Judgement calls:

- The word "requester" also appeared in a comment in the service worker's file, about the same request topics. The run changed it to "publisher" there too, so one word names the role in both files.
- After the bus stopped testing for Chrome's tab lookup function, the service worker test helper's stand-in for that function has no known use, because the service worker names its tab in every message. The run corrected the comment that called the stand-in required and kept the stand-in, because removing it is a test edit beyond a false comment.
- No cleanup was reverted.

Group B findings from the review or the check: none.

Group A findings left unmade:

- `chrome-extension/tests/controller-tests.js`, the two comments that call the content script's published topics "reports" (from the review). The reviewer marked the lines as ones that can stay.
- `chrome-extension/app/bus.js:269-270`, "its publisher holds its own longest wait" (from the check). The sentence holds for a capture submit and not for the question of whether submits are on, which has no wait. The check marked the lines as ones that can stay.

Totals: 1 file; find returned 27 Group A and 5 Group B; 32 Group A cleanups made (27 from find, 5 from the check); 0 reverted; 2 Group A findings left unmade.

Remaining files for the next run: none.

## Commits

- `b8253ab07e1e0fa0eb91a2ac596bc0151bc06820` refactor: tidy chrome-extension/app/bus.js
- `2c20b3a7967b46d3c6c940c1a6c55b0067eff7ca` refactor: correct test comments about the bus listener and requests

## Reviews

### Review of b8253ab0, round 1: APPROVE

- Group A, trivial, can stay: "reports" stands for published topics in two comments of `chrome-extension/tests/controller-tests.js` ("The content script's seven reports to the sidebar" and "The content script's seven reports. Every one broadcasts"). Not made.
- No defect in the branch's changes, no defect on main, no Group B finding.

### Check of the whole branch

The check returns no verdict. It found no defect in the branch's changes, no defect on main, and no Group B finding. Its six findings are Group A, and each text was on main before the branch:

1. `chrome-extension/tests/sidebar-tests.js:583-584`: the comment says `content.js` keeps a message listener. It registers none. Fixed.
2. `chrome-extension/tests/pillbox-tests.js:2011-2013`: the same false claim. Fixed.
3. `chrome-extension/tests/source-checks-tests.js:676` and `:738`: a comment and a test name call the bus's listener the `content.js` listener. Fixed.
4. `chrome-extension/tests/source-checks-tests.js:1917-1919`: the comment says every later tab query is the bus finding a tab for the sidebar's reads. The sidebar passes its bound tab's ID, so the bus runs no query. Fixed.
5. `chrome-extension/tests/bus-tests.js:610-612`: the comment says the model publishes every state change and every view redraws from it. The controller and the table pillbox view publish some too. Fixed.
6. `chrome-extension/app/bus.js:269-270`: the "longest wait" sentence. Can stay. Not made.

## Test suites

Run by the orchestrator agent on the final text, before the second commit:

| Suite or check | Result |
| --- | --- |
| `node chrome-extension/tests.js` | 6699 passed, 0 failed |
| `node js/tests.js` | 916 passed, 0 failed |
| `node js/doc-tests.js` | 92 passed, 0 failed |
| `node claude-code-plugin/tests.js` | 140 passed, 0 failed |
| `node scripts/build-sheets.js --check` | no difference reported |
| `node scripts/comment-pointers.js --check` | passed |
| `scripts/check-vocab.sh --range origin/main HEAD` (after the commit) | passed |

The action subagent also ran the Sheets build and the extension suite after each of its cleanups. The Python suite and the test page check did not run: the branch changes no Python file and no section of the manual test page.

## Issue drafts

None. No review found a defect on main.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 11 min · 4.1M tokens · 85% cached · 14% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  355k    96%     3%
find                first  1     2 min   999k    83%     16%
action              first  1     6 min   1.2M    87%     12%
review              first  1     1 min   456k    76%     23%
check               first  1     1 min   832k    82%     17%
orchestrator agent  fixes  1     <1 min  304k    95%     4%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     11 min  3.8M    84%     14%
fixes  -     -     <1 min  304k    95%     4%

Orchestrator agent, first pass, by file (setup before the first file: 1 turns, 85k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  323    3      86k               270k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  323    27 A / 5 B  999k  1.2M    456k
```

Findings: A 27, B 5
