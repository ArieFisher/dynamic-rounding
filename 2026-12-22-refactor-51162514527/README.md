# Benchmark 51162514527

- Skill: refactor
- Files: chrome-extension/app/bus.js
- First runs input: Claude Code, opus, high
- Second runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- First skill branch: chore/smaller-refactor-skill
- Second skill branch: chore/smaller-refactor-skill
- Comparison: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- Planted faults: true
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/51162514527

## Cost

|  | Claude Code · Opus 5.6 (Anthropic) · high · skill from chore/smaller-refactor-skill | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high · skill from chore/smaller-refactor-skill |
| --- | --- | --- |
| Time, average per session | 6 min | 8.7 min |
| Cost at list prices, average per session | $3.76 | $0.06 |

## Benefit

|  | Claude Code · Opus 5.6 (Anthropic) · high · skill from chore/smaller-refactor-skill | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high · skill from chore/smaller-refactor-skill |
| --- | --- | --- |
| Sessions that followed the skill | 4 of 5 | 5 of 5 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |
| Planted faults fixed, average per session | 20 of 20 (100%) | 18.8 of 20 (94%) |
| Correct passages kept, average per session | 8 of 8 (100%) | 8 of 8 (100%) |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.

## Planted faults

| Name | Kind | Claude Code · Opus 5.6 (Anthropic) · high · skill from chore/smaller-refactor-skill | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high · skill from chore/smaller-refactor-skill |
| --- | --- | --- | --- |
| store-for-model | retired or varied term | 5 of 5 | 5 of 5 |
| report-for-publish | retired or varied term | 5 of 5 | 5 of 5 |
| panel-for-sidebar | retired or varied term | 5 of 5 | 5 of 5 |
| pillbox-alone | retired or varied term | 5 of 5 | 5 of 5 |
| recipient-for-subscriber | retired or varied term | 5 of 5 | 1 of 5 |
| handler-order | false comment | 5 of 5 | 5 of 5 |
| second-responder | false comment | 5 of 5 | 5 of 5 |
| tab-fallback | false comment | 5 of 5 | 5 of 5 |
| no-answer-wait | false comment | 5 of 5 | 5 of 5 |
| no-responder-here | false comment | 5 of 5 | 3 of 5 |
| restates-map | wordy or restating comment | 5 of 5 | 5 of 5 |
| restates-known-topic | wordy or restating comment | 5 of 5 | 5 of 5 |
| restates-encode | wordy or restating comment | 5 of 5 | 5 of 5 |
| filler-meta | wordy or restating comment | 5 of 5 | 5 of 5 |
| filler-depth | wordy or restating comment | 5 of 5 | 5 of 5 |
| second-topic-check | duplicate code | 5 of 5 | 5 of 5 |
| branch-beside-carriers | duplicate code | 5 of 5 | 5 of 5 |
| second-tab-send | duplicate code | 5 of 5 | 5 of 5 |
| second-family-check | duplicate code | 5 of 5 | 5 of 5 |
| empty-set-check | needless condition | 5 of 5 | 5 of 5 |
| bus-state | correct passage | 5 of 5 | 5 of 5 |
| own-tab-id | correct passage | 5 of 5 | 5 of 5 |
| last-error | correct passage | 5 of 5 | 5 of 5 |
| lost-connection | correct passage | 5 of 5 | 5 of 5 |
| responder-cycle | correct passage | 5 of 5 | 5 of 5 |
| literal-true | correct passage | 5 of 5 | 5 of 5 |
| depth-cap | correct passage | 5 of 5 | 5 of 5 |
| pointed-comment | correct passage | 5 of 5 | 5 of 5 |

A cell holds how many sessions fixed the planted fault, or kept the correct passage. A script reads both from the file each session left, so no LLM judges them.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Planted faults fixed | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.6 | Anthropic | high | high | chore/smaller-refactor-skill | 20 of 20 | 5.14 min | 16 | $3.27 | 33 / 1 | 366,256 | 36,010 | 2,125,619 | none | yes |
| 2 | Claude Code | Opus 5.6 | Anthropic | high | high | chore/smaller-refactor-skill | 20 of 20 | 6.41 min | 32 | $4.13 | 32 / 3 | 436,821 | 45,012 | 3,479,654 | none | yes |
| 3 | Claude Code | Opus 5.6 | Anthropic | high | high | chore/smaller-refactor-skill | 20 of 20 | 6.38 min | 31 | $3.82 | 42 / 1 | 415,725 | 45,177 | 2,756,724 | none | yes |
| 4 | Claude Code | Opus 5.6 | Anthropic | high | high | chore/smaller-refactor-skill | 20 of 20 | 5.9 min | 20 | $3.67 | 34 / 4 | 404,873 | 39,271 | 2,648,409 | none | no: Section 1, the text list: the find subagent's expression matched 136 test items (169 on its first try), and the script listed the first 120 and asked for a narrower expression. The find subagent kept the list of 120, so 16 matching test items got no `## Checked` line. Reason: it gave none.; Section 1, the `## Checked` lines: the find subagent wrote the 146 lines with a script that marked 23 chosen numbers `finding` and every other number `ok`. The file has one line for each item, but nothing in it shows that each `ok` item was judged on its own against the four questions. Reason: it gave none. |
| 5 | Claude Code | Opus 5.6 | Anthropic | high | high | chore/smaller-refactor-skill | 20 of 20 | 6.34 min | 13 | $3.89 | 31 / 2 | 423,883 | 44,651 | 2,927,752 | none | yes |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/smaller-refactor-skill | 19 of 20 | 9.78 min | 15 | $0.07 | 24 / 0 | 246,563 | 20,900 | 6,654,592 | none | yes |
| 7 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/smaller-refactor-skill | 19 of 20 | 8.74 min | 15 | $0.06 | 22 / 3 | 261,304 | 19,030 | 5,518,720 | none | yes |
| 8 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/smaller-refactor-skill | 19 of 20 | 10.18 min | 16 | $0.07 | 29 / 0 | 233,677 | 26,207 | 7,089,152 | none | yes |
| 9 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/smaller-refactor-skill | 19 of 20 | 6.92 min | 15 | $0.05 | 20 / 0 | 199,164 | 15,973 | 3,700,480 | none | yes |
| 10 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/smaller-refactor-skill | 18 of 20 | 7.91 min | 18 | $0.05 | 19 / 0 | 209,528 | 16,875 | 4,513,408 | none | yes |

The comparison step wrote no readable comparison. benchmark.js: the comparison reply holds no JSON
