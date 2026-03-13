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
- Codex: detects local data presence and reports unsupported precise-token status.
- Cursor: detects local data presence and reports unsupported precise-token status.

## Notes

- The tool stores its own scan state in `~/.ai-token-monitor/state.json`.
- v1 is macOS-oriented and uses passive log reading only.
