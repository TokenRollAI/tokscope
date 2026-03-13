# Tokscope

Tokscope 是一个用 TypeScript 编写的 CLI + TUI 工具，用来监控本地 AI coding 工具的 token 用量。

## 这个版本包含什么

- 可直接发布为 npm 包
- 发布后可通过 `npx tokscope ...` 直接运行
- Claude / Codex 支持本地精确 token 统计
- Cursor / Antigravity 明确展示支持状态，不伪造数据
- 更完整的终端 TUI
- `llmdoc/` 项目文档
- 单元测试覆盖核心解析、聚合和渲染逻辑

## 安装与运行

```bash
npm install
npm run build
npx tokscope monitor
```

常用命令：

```bash
tokscope monitor
tokscope monitor 2
tokscope scan
tokscope scan --json
tokscope sources
```

## 当前支持的数据源

- Claude：读取 `~/.claude/projects/**/*.jsonl`
- Codex：读取 `~/.codex/sessions/**/*.jsonl`
- Cursor：当前版本只做安装和配置探测
- Antigravity：当前版本只做实验性的 quota 快照探测，例如 `remainingFraction`

## 发布到 npm

包信息已经按公开 npm 包配置好：

```bash
npm install
npm test
npm run build
npm publish --access public
```

## 开发

```bash
npm install
npm test
npm run typecheck
npm run monitor
```

## 文档

- 项目文档： [llmdoc/index.md](./llmdoc/index.md)
- English README： [README.en.md](./README.en.md)
