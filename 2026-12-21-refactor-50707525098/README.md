# Benchmark 50707525098

- Skill: refactor
- Files: chrome-extension/app/model.js
- First runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- Second runs input: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- First skill branch: main
- Second skill branch: chore/refactor-skill-before-1175
- Comparison: opencode, deepseek-ai/DeepSeek-V4.1-Flash-1214, high
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50707525098

## Cost

|  | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high · skill from chore/refactor-skill-before-1175 |
| --- | --- | --- |
| Time, average per session | 14.4 min | 13.9 min |
| Cost at list prices, average per session | $0.09 | $0.09 |

## Benefit

|  | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high | opencode · DeepSeek V4.1 Flash 1214 (DeepInfra) · high · skill from chore/refactor-skill-before-1175 |
| --- | --- | --- |
| Sessions that followed the skill | 3 of 5 | 2 of 5 |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 11.24 min | 18 | $0.07 | 3 / 1 | 272,941 | 18,240 | 5,884,928 | none | yes |
| 2 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 15.48 min | 20 | $0.10 | 5 / 0 | 360,274 | 27,196 | 9,068,160 | none | no: None.; # Refactor benchmark output; Agent: opencode; LLM: DeepSeek V4.1 Flash 1214 (deepinfra/deepseek-ai/DeepSeek-V4.1-Flash-1214) |
| 3 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 26.1 min | 29 | $0.17 | 16 / 3 | 482,372 | 41,041 | 23,281,792 | none | yes |
| 4 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 10.03 min | 21 | $0.07 | 4 / 1 | 305,930 | 16,080 | 5,127,552 | none | no: Wrote the final report after deleting the findings file rather than before it, using the findings lines already copied into this output file. |
| 5 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | main | 8.96 min | 21 | $0.07 | unread | 302,092 | 14,856 | 7,061,888 | none | yes |
| 6 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/refactor-skill-before-1175 | 11.43 min | 22 | $0.08 | 5 / 1 | 309,583 | 21,750 | 6,991,360 | none | no: None.; # Refactor run: chrome-extension/app/model.js; Agent: opencode; LLM: DeepSeek V4.1 Flash 1214 (provider: deepinfra); Mode: full; Run label: asx; Branch: refactor/asx-20261221; Start time (UTC): 2026-12-21T01:27:42Z |
| 7 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/refactor-skill-before-1175 | 10.91 min | 20 | $0.08 | 4 / 0 | 339,646 | 19,981 | 8,310,656 | none | no: The check subagent prompt omitted the two extra Group A cleanups that Categorize adds to the "needs no decision" list; section 4 asks for the list as section 3 gives it. |
| 8 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/refactor-skill-before-1175 | 18.41 min | 25 | $0.12 | 5 / 0 | 441,304 | 30,547 | 12,824,576 | none | no: Told the find and action subagents to read `docs/private/benchmark-skill/SKILL.md` instead of `.agents/skills/refactor/SKILL.md`, as the benchmark rules require. |
| 9 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/refactor-skill-before-1175 | 14.26 min | 24 | $0.09 | 3 / 0 | 366,028 | 23,983 | 7,344,896 | none | yes |
| 10 | opencode | DeepSeek V4.1 Flash 1214 | DeepInfra | high | high | chore/refactor-skill-before-1175 | 14.27 min | 21 | $0.09 | 3 / 1 | 320,249 | 23,321 | 8,144,256 | none | yes |

The comparison step wrote no readable comparison. benchmark.js: the comparison reply holds no JSON
