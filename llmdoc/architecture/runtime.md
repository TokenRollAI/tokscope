# Runtime Architecture

Entry points:

- `src/cli.ts`: command parsing, monitor lifecycle, keyboard handling
- `src/collector.ts`: adapter orchestration, aggregate-state persistence
- `src/render.ts`: text, JSON, and TUI rendering

Core flow:

1. adapters discover source availability
2. adapters scan source-specific logs or transcripts
3. collector merges incremental events into persisted aggregate state
4. renderers format summaries for scan, sources, or monitor output

Persistence:

- state file path is derived in `src/paths.ts`
- aggregate sessions and daily totals are stored locally
- source-specific incremental offsets are stored per adapter

TUI behavior:

- alternate screen buffer
- periodic refresh
- key handling for `q`, `r`, and `ctrl+c`
