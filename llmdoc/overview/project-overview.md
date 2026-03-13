# Project Overview

Tokscope is a local observability tool for AI coding usage.

Primary users:

- developers switching between Claude, Codex, Cursor, and Antigravity
- teams that want a lightweight CLI before building hosted analytics

Current support model:

- Claude: exact local token parsing
- Codex: exact local token parsing
- Cursor: source detection only
- Antigravity: experimental quota snapshot detection only

Packaging goal:

- public npm package
- executable via `npx tokscope`
