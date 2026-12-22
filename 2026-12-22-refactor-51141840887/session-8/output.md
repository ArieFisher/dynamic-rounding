# Refactor run: chrome-extension/app/bus.js

## Findings

Line 31: "the store" is a retired synonym for the application model; say "the application model" [A]
Line 57: "The panel's requests" uses retired "panel" for the sidebar; say "The sidebar's requests" [A]
Lines 66-67: comment says these content-script topics are for the sidebar, but state:placementFault (lines 77-78) goes to the service worker; say extension pages or include the service worker [A]
Line 76: "A pillbox the view drew wrong" uses retired "pillbox" alone; say "A table pillbox the table pillbox view drew wrong" [A]
Lines 76-77: "the table's index in the registry" differs from vocabulary and design "the table's place in the registry"; use "place" [A]
Lines 82-84: the two-line comment and the inline "// topic name -> Set<handler>" repeat the map's contents; keep one [A]
Lines 86-87: comment restates isKnownTopic; delete it [A]
Lines 100-101: comment restates encodeMessage; delete or shorten it [A]
Lines 82-84, 113-121, 137, 142, 149-150, 154, 275, 284: code and comments call the subscriber or responder a "handler"; use vocabulary's "subscriber" and "responder" [A]
Lines 137-138: comment says the newest subscription runs first, but Set iteration runs subscribers in insertion order, oldest first [A]
Lines 140-143: meta.tabId comment is wordy; cut the filler and keep the fact and reason [A]
Line 147: if (set.size === 0) return; never changes the result because the following loop over an empty set does nothing; remove it [A]
Lines 154-158: depth-guard comment is wordy ("As a general matter, and for all practical purposes..."); cut extra words and keep the cap and reason [A]
Lines 113-116: subscribe repeats assertKnownTopic's unknown-topic check; call assertKnownTopic(topic) [A]
Lines 210-211: comment says a tab-routed send with no tab ID goes to every open tab of the current window, but code queries the active tab of the current window and sends only to tabs[0]; correct the comment [A]
Lines 215 and 296: comments call the caller a "requester"; vocabulary's term is "publisher" [A]
Lines 230-232: explicit tabId branch repeats the deliver closure's send; call deliver(opts.tabId) [A]
Lines 253-256: publish dispatches routes with an if/else while request uses the CARRIERS map; use CARRIERS[route] in both [A]
Lines 261-262: comment says a second responder registration replaces the first, but respond throws (and vocabulary says it fails); correct the comment [A]
Lines 277-280: respond repeats assertRequestFamily's family check and error; call assertRequestFamily(topic, 'respond') [A]
Lines 294-295: comment says an absent answer arrives after a five-second wait, contradicting vocabulary's request-topic rule ("fails immediately, with no waiting period") and the code holds no timer; correct the comment [A]

## Steps not followed

None.

## Run details

- Agent: opencode
- LLM: DeepSeek V4.1 Flash 1214 (provider deepinfra)
- Mode: full
- Run label: asx
- Start time (UTC): 2026-12-22T18:55:15Z
- Branch: refactor/asx-20261222
- Input batch: chrome-extension/app/bus.js
- Commits:
  - `43585bd21ea69bf369c086d99306e5c95f2df5b4` refactor: clean up chrome-extension/app/bus.js comments and duplicates
- Reviews:
  - Review subagent: APPROVE, no findings.
  - Check subagent: no findings.
- Test suites:
  - `node scripts/build-sheets.js`: passed (printed `js/round_dynamic.js` and `claude-code-plugin/hooks/library.js`, no changed files).
  - `node chrome-extension/tests.js`: Passed 6699, Failed 0.
- Issue drafts: None.

## Report

For `chrome-extension/app/bus.js`:

Group B findings: None.

Find returned 21 Group A and 0 Group B findings; the run made 21 Group A cleanups.

Judgement calls and reverted cleanups: None.

Totals: 21 Group A, 0 Group B; 21 Group A cleanups made.

Remaining files: None.

## Cost

```text
Refactor cost: refactor/asx-20261222, mode full, 1 files (estimates)
Elapsed 14 min · 11.0M tokens · 96% cached · 0% written

By agent and pass
Agent               Pass   Runs  Time    Tokens  Cached  Written
orchestrator agent  first  1     <1 min  832k    96%     0%
find                first  1     4 min   1.2M    89%     0%
action              first  1     6 min   7.3M    99%     0%
review              first  1     2 min   888k    92%     0%
check               first  1     1 min   735k    87%     0%

By pass
Agent  Pass  Runs  Time    Tokens  Cached  Written
first  -     -     13 min  11.0M   96%     0%

Orchestrator agent, first pass, by file (setup before the first file: 2 turns, 116k)
File                         Lines  Turns  Context at start  Tokens
chrome-extension/app/bus.js  332    9      60k               577k

Find, action, and review, by file
File                         Lines  Findings    Find  Action  Review
chrome-extension/app/bus.js  332    21 A / 0 B  1.2M  7.3M    888k
```

Findings: A 21, B 0
