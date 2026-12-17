# Benchmark 50150165592

- Skill: refactor
- Files: chrome-extension/core/ladder.js
- First runs input: opencode, XiaomiMiMo/MiMo-V2.6-Pro, high
- Second runs input: opencode, moonshotai/Kimi-K3.1-Pro, high
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50150165592

The person who started the run cancelled it after about 80 minutes, before any session on the first runs input finished, so the comparison step did not run. The figures below cover the five finished sessions on the second runs input. The report holds no findings rows and no pool.

## Cost

|  | opencode · Kimi K3.1 Pro (DeepInfra) · high |
| --- | --- |
| Time, average per session | 27.7 min |
| Cost at list prices, average per session | $3.53 |

## Benefit

|  | opencode · Kimi K3.1 Pro (DeepInfra) · high |
| --- | --- |
| Sessions that followed the skill | 5 of 5 |
| Sessions with every suite passing | 5 of 5 |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 6 | opencode | Kimi K3.1 Pro | DeepInfra | high | high | 22.1 min | 21 | $2.85 | 4 / 0 | 841,319 | 18,561 | 4,463,872 | none | yes |
| 7 | opencode | Kimi K3.1 Pro | DeepInfra | high | high | 34.11 min | 40 | $3.73 | 10 / 0 | 1,052,457 | 24,146 | 6,295,296 | none | yes |
| 8 | opencode | Kimi K3.1 Pro | DeepInfra | high | high | 29.2 min | 33 | $3.36 | 6 / 0 | 870,219 | 25,886 | 6,401,024 | none | yes |
| 9 | opencode | Kimi K3.1 Pro | DeepInfra | high | high | 26.57 min | 29 | $3.46 | 6 / 0 | 839,853 | 21,353 | 7,305,984 | none | yes |
| 10 | opencode | Kimi K3.1 Pro | DeepInfra | high | high | 26.75 min | 46 | $4.24 | 6 / 0 | 1,006,424 | 27,654 | 9,578,240 | none | yes |
