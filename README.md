# AI Token Monitor

Local terminal monitor for AI coding tool token usage.

## Commands

```bash
npm run scan
npm run scan -- --json
npm run sources
npm run monitor
```

## Scope

- Claude: parses `~/.claude/projects/**/*.jsonl` and aggregates exact token usage.
- Codex: parses `~/.codex/sessions/**/*.jsonl` and aggregates exact token usage from `token_count` events.
- Cursor: detects local data presence and reports unsupported precise-token status. v1 reserves support for Admin API or exported usage snapshots.
- Antigravity: detects local install data and extracts experimental quota snapshots such as `remainingFraction` when available, but does not claim exact local token counts.

## Notes

- The tool stores its own scan state in `~/.ai-token-monitor/state.json`.
- v1 is macOS-oriented and uses passive log reading only.
- Cursor/Antigravity do not yet expose reliable local exact-token logs on this machine, so they are surfaced with explicit support-state messaging instead of guessed numbers.
