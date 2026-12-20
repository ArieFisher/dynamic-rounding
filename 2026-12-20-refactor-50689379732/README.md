# Benchmark 50689379732

- Skill: refactor
- Files: chrome-extension/app/model.js chrome-extension/app/bus.js chrome-extension/core/ladder.js
- First runs input: Claude Code, opus, high
- Second runs input: Claude Code, opus, high
- First skill branch: main
- Second skill branch: chore/refactor-skill-before-1175
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50689379732

## Cost

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · high · skill from chore/refactor-skill-before-1175 |
| --- | --- | --- |
| Time, average per session | 18.9 min | 19.2 min |
| Cost at list prices, average per session | $10.11 | $10.45 |

## Benefit

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · high · skill from chore/refactor-skill-before-1175 |
| --- | --- | --- |
| Sessions that followed the skill | 1 of 4 (4 of 5 sessions read) | 1 of 3 (3 of 5 sessions read) |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 17.74 min | 44 | $10.88 | 16 / 3 | 979,654 | 106,494 | 17,607,320 | none | yes |
| 2 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 19.22 min | 29 | $10.36 | unread | 915,007 | 105,239 | 17,941,302 | none | no: (pending) |
| 3 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 19.24 min | 26 | $10.10 | unread | 874,578 | 106,559 | 17,544,962 | none | no: (in progress) |
| 4 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 19.21 min | 31 | $10.07 | unread | 825,945 | 103,082 | 18,898,179 | none | no: (In progress.) |
| 5 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 19.09 min | 30 | $9.12 | unread | 783,106 | 97,815 | 15,807,931 | none | unread |
| 6 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 19.1 min | 45 | $11.04 | unread | 978,055 | 116,756 | 18,476,150 | none | no: (in progress) |
| 7 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 19.31 min | 35 | $9.51 | unread | 901,768 | 95,879 | 14,885,985 | none | unread |
| 8 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 19.11 min | 32 | $10.56 | unread | 969,132 | 119,236 | 16,607,755 | none | unread |
| 9 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 19.12 min | 50 | $10.61 | 22 / 9 | 922,354 | 120,649 | 17,166,148 | none | yes |
| 10 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 19.27 min | 45 | $10.52 | unread | 955,330 | 107,836 | 16,461,749 | none | no: (pending) |

The comparison step wrote no readable comparison. benchmark.js: the comparison reply holds no JSON
