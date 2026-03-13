import test from "node:test";
import assert from "node:assert/strict";
import { claudeInternals } from "../src/adapters/claude.js";

test("parseUsageRecord extracts Claude usage fields", () => {
  const line = JSON.stringify({
    sessionId: "session-1",
    cwd: "/Users/djj/code/sample",
    timestamp: "2026-03-13T10:00:00.000Z",
    message: {
      usage: {
        input_tokens: 120,
        output_tokens: 45,
        cache_creation_input_tokens: 7,
        cache_read_input_tokens: 9,
      },
    },
  });

  const record = claudeInternals.parseUsageRecord(line, "/tmp/example.jsonl");
  assert.deepEqual(record, {
    source: "claude",
    sessionId: "session-1",
    projectPath: "/Users/djj/code/sample",
    timestamp: "2026-03-13T10:00:00.000Z",
    inputTokens: 120,
    outputTokens: 45,
    totalTokens: 165,
    cacheCreationTokens: 7,
    cacheReadTokens: 9,
  });
});

test("parseUsageRecord ignores records without usage", () => {
  const line = JSON.stringify({
    sessionId: "session-1",
    message: {
      role: "assistant",
      content: "hello",
    },
  });

  assert.equal(claudeInternals.parseUsageRecord(line, "/tmp/example.jsonl"), null);
});

test("decodeProjectPath reconstructs Claude project directory names", () => {
  const value = claudeInternals.decodeProjectPath(
    "/Users/djj/.claude/projects/-Users-djj-code-sample/session.jsonl",
  );
  assert.equal(value, "Users/djj/code/sample");
});
