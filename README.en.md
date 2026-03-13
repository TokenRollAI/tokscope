# Tokscope

Tokscope is a TypeScript CLI and terminal dashboard for monitoring token usage from local AI coding tools.

## Why this package

- Publishable npm package with a `tokscope` binary
- Works directly through `npx tokscope ...`
- Tracks exact usage from local Claude and Codex transcripts
- Reports unsupported or partially supported sources clearly instead of guessing
- Ships with `llmdoc/` and unit tests

## Install

```bash
npm install
npm run build
```

Run without installing globally:

```bash
npx tokscope monitor
```

## Commands

```bash
tokscope monitor
tokscope monitor 2
tokscope scan
tokscope scan --json
tokscope sources
```

## Supported sources

- Claude: exact usage from `~/.claude/projects/**/*.jsonl`
- Codex: exact usage from `~/.codex/sessions/**/*.jsonl`
- Cursor: installation and configuration detection only in the current version
- Antigravity: experimental quota snapshot detection such as `remainingFraction`

## npm publishing

The package metadata is already set for public npm publishing:

```bash
npm install
npm test
npm run build
npm publish --access public
```

## Development

```bash
npm install
npm test
npm run typecheck
npm run monitor
```

## Documentation

- Project docs: [llmdoc/index.md](./llmdoc/index.md)
- Chinese README: [README.zh-CN.md](./README.zh-CN.md)
