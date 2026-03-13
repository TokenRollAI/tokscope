# Tokscope

English | [简体中文](./README.zh-CN.md)

Tokscope is a terminal token monitor for local AI coding tools.

Tokscope 是一个面向本地 AI coding 工具的终端 token 监控器。

## Highlights | 特性

- `npx tokscope monitor` to launch a live TUI dashboard
- Exact local usage parsing for Claude and Codex
- Explicit support-state reporting for Cursor and Antigravity
- TypeScript codebase with unit tests
- `llmdoc/` included for project context and release workflows

## Quick Start | 快速开始

```bash
npx tokscope monitor
npx tokscope scan --json
npx tokscope sources
```

## Publish to npm | 发布到 npm

```bash
npm install
npm run build
npm publish --access public
```

## Docs | 文档

- English guide: [README.en.md](./README.en.md)
- 中文说明: [README.zh-CN.md](./README.zh-CN.md)
- Project docs: [llmdoc/index.md](./llmdoc/index.md)
