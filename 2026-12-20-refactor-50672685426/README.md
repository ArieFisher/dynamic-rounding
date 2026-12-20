# Benchmark 50672685426

- Skill: refactor
- Files: chrome-extension/app/model.js chrome-extension/app/bus.js chrome-extension/core/ladder.js
- First runs input: Claude Code, opus, high
- Second runs input: Claude Code, opus, high
- First skill branch: main
- Second skill branch: chore/refactor-skill-before-1175
- Workflow run: https://github.com/ArieFisher/dynamic-rounding/actions/runs/50672685426

## Cost

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · high · skill from chore/refactor-skill-before-1175 |
| --- | --- | --- |
| Time, average per session | 16 s | 13 s |
| Cost at list prices, average per session | $0.35 | $0.33 |

## Benefit

|  | Claude Code · Opus 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · high · skill from chore/refactor-skill-before-1175 |
| --- | --- | --- |
| Sessions that followed the skill | 0 of 2 (2 of 5 sessions read) | 0 of 2 (2 of 5 sessions read) |
| Sessions with every suite passing | 5 of 5 | 5 of 5 |

A session followed the skill when its output file lists no step it did not follow; the session prompt asks for the list. The suites ran on each session's changes after the session ended.

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Skill | Time | Turns | Cost | Reported A / B findings | New input tokens | Output tokens | Cache read | Failing suites | Followed the skill |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 17 s | 7 | $0.44 | unread | 65,819 | 1,735 | 376,200 | none | unread |
| 2 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 14 s | 9 | $0.13 | unread | 1,539 | 1,422 | 454,372 | none | no: (pending) |
| 3 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 10 s | 6 | $0.07 | unread | 845 | 987 | 222,737 | none | unread |
| 4 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 16 s | 7 | $0.12 | unread | 1,297 | 1,704 | 376,507 | none | no: (Pending.) |
| 5 | Claude Code | Opus 5.5 | Anthropic | high | high | main | 22 s | 10 | $0.99 | unread | 128,698 | 2,380 | 605,759 | none | unread |
| 6 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 9 s | 3 | $0.06 | unread | 5,048 | 477 | 140,402 | none | unread |
| 7 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 18 s | 10 | $0.61 | unread | 63,877 | 1,817 | 386,668 | none | no: (Pending.) |
| 8 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 6 s | 3 | $0.10 | unread | 9,463 | 568 | 135,987 | none | unread |
| 9 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 17 s | 7 | $0.46 | unread | 71,129 | 1,735 | 367,464 | none | no: (pending) |
| 10 | Claude Code | Opus 5.5 | Anthropic | high | high | chore/refactor-skill-before-1175 | 16 s | 8 | $0.42 | unread | 62,519 | 1,788 | 377,318 | none | unread |

The comparison step wrote no readable comparison. benchmark.js: the comparison reply holds no JSON
