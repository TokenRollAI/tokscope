import assert from "node:assert/strict";
import test from "node:test";
import { aggregateUsage } from "../src/aggregate.js";

test("aggregateUsage groups sessions and days", () => {
  const events = [
    {
      source: "claude" as const,
      sessionId: "s1",
      projectPath: "/tmp/a",
      timestamp: "2026-03-13T10:00:00.000Z",
      inputTokens: 10,
      outputTokens: 5,
      totalTokens: 15,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    },
    {
      source: "claude" as const,
      sessionId: "s1",
      projectPath: "/tmp/a",
      timestamp: "2026-03-13T11:00:00.000Z",
      inputTokens: 3,
      outputTokens: 2,
      totalTokens: 5,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    },
    {
      source: "claude" as const,
      sessionId: "s2",
      projectPath: "/tmp/b",
      timestamp: "2026-03-12T11:00:00.000Z",
      inputTokens: 7,
      outputTokens: 1,
      totalTokens: 8,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    },
  ];

  const summary = aggregateUsage(events, new Date("2026-03-13T12:00:00.000Z").getTime());
  assert.equal(summary.todayTotals.totalTokens, 20);
  assert.equal(summary.sessions.length, 2);
  assert.equal(summary.sessions[0]?.sessionId, "s1");

  const day13 = summary.dailyTotals.find((entry) => entry.day === "2026-03-13");
  const day12 = summary.dailyTotals.find((entry) => entry.day === "2026-03-12");
  assert.equal(day13?.totalTokens, 20);
  assert.equal(day12?.totalTokens, 8);
});
