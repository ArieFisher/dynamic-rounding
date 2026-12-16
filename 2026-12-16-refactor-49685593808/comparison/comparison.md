## Cost

|  | Claude Code · Sonnet 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| Time | 8 min | 2.5 min |
| Cost at list prices | $1.50 | $2.00 |

## Benefit

|  | Claude Code · Sonnet 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| A findings (no decision needed) | 3.5 | 6 |
| B findings (decisions for the product manager) | 1.5 | 1.5 |

## Sessions

| Session | Agent | LLM | Provider | Effort | Subagent effort | Time | Turns | Cost | A / B findings | New input tokens | Output tokens | Cache read |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 11.8 min | 23 | $1.53 | 3 / 1 | 313,572 | 27,190 | 4,367,319 |
| 2 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 9.31 min | 23 | $1.63 | 6 / 2 | 334,479 | 31,623 | 4,494,485 |
| 3 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 4.51 min | 20 | $1.33 | 1 / 1 | 307,596 | 21,782 | 3,109,341 |
| 4 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 12.48 min | 20 | $1.44 | 5 / 1 | 341,388 | 19,392 | 2,773,723 |
| 5 | Claude Code | Sonnet 5.5 | Anthropic | high | high | 2.82 min | 17 | $1.25 | 2 / 2 | 293,696 | 20,173 | 2,826,366 |
| 6 | Claude Code | Opus 5.5 | Anthropic | low | low | 2.41 min | 9 | $1.86 | 4 / 1 | 251,405 | 10,916 | 1,822,736 |
| 7 | Claude Code | Opus 5.5 | Anthropic | low | low | 2.12 min | 13 | $2.48 | 6 / 2 | 326,541 | 12,046 | 1,996,469 |
| 8 | Claude Code | Opus 5.5 | Anthropic | low | low | 2.29 min | 13 | $2.07 | 7 / 2 | 264,691 | 13,564 | 2,115,999 |
| 9 | Claude Code | Opus 5.5 | Anthropic | low | low | 4.24 min | 20 | $2.50 | 8 / 1 | 280,443 | 18,845 | 3,343,421 |
| 10 | Claude Code | Opus 5.5 | Anthropic | low | low | 2.42 min | 14 | $1.94 | 4 / 1 | 253,579 | 10,931 | 2,132,851 |

## Coverage

|  | Claude Code · Sonnet 5.5 (Anthropic) · high | Claude Code · Opus 5.5 (Anthropic) · low |
| --- | --- | --- |
| Sessions counted | 3 of 5 sessions | 5 of 5 sessions |
| Coverage, A findings | 14% | 24% |
| Coverage, B findings | 6% | 6% |

The pool holds 24 distinct findings from all 10 sessions.
The cost and benefit tables above still cover every session, shed sessions included.
One LLM matched the findings by their text, with no tools, so each count is a judgement.

## Coverage by session

| Session | A findings | B findings | Counted |
| --- | --- | --- | --- |
| 1 | 3 of 24 | 1 of 24 | no: skipped the re-review of its last commit, a fix to a round-2 review finding; the check subagent read it in place of the reviewer |
| 2 | 6 of 24 | 2 of 24 | yes |
| 3 | 1 of 24 | 1 of 24 | yes |
| 4 | 3 of 24 | 1 of 24 | yes |
| 5 | 2 of 24 | 2 of 24 | no: skipped the second review round after its fix to the review's finding; reran the suites in place of the reviewer |
| 6 | 4 of 24 | 1 of 24 | yes |
| 7 | 6 of 24 | 2 of 24 | yes |
| 8 | 7 of 24 | 2 of 24 | yes |
| 9 | 8 of 24 | 1 of 24 | yes |
| 10 | 4 of 24 | 1 of 24 | yes |
