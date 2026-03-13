import assert from "node:assert/strict";
import test from "node:test";
import { codexInternals } from "../src/adapters/codex.js";

test("parseSessionMeta extracts Codex session identity", () => {
  const line = JSON.stringify({
    type: "session_meta",
    payload: {
      id: "codex-session-1",
      cwd: "/tmp/project",
    },
  });

  assert.deepEqual(codexInternals.parseSessionMeta(line, "/tmp/file.jsonl"), {
    sessionId: "codex-session-1",
    projectPath: "/tmp/project",
  });
});

test("parseTokenEvent extracts incremental Codex token usage", () => {
  const line = JSON.stringify({
    timestamp: "2026-03-13T05:05:15.930Z",
    type: "event_msg",
    payload: {
      type: "token_count",
      info: {
        last_token_usage: {
          input_tokens: 40095,
          cached_input_tokens: 39936,
          output_tokens: 306,
          reasoning_output_tokens: 40,
          total_tokens: 40401,
        },
      },
    },
  });

  assert.deepEqual(
    codexInternals.parseTokenEvent(
      line,
      { sessionId: "codex-session-1", projectPath: "/tmp/project" },
      "/tmp/file.jsonl",
    ),
    {
      source: "codex",
      sessionId: "codex-session-1",
      projectPath: "/tmp/project",
      timestamp: "2026-03-13T05:05:15.930Z",
      inputTokens: 40095,
      outputTokens: 306,
      totalTokens: 40401,
      cacheCreationTokens: 0,
      cacheReadTokens: 39936,
    },
  );
});
