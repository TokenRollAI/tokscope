import assert from "node:assert/strict";
import test from "node:test";
import { renderMonitor, renderTextSummary } from "../src/render.js";
import type { SourceStatus, UsageSummary } from "../src/types.js";

const summary: UsageSummary = {
  todayKey: "2026-03-13",
  todayTotals: {
    inputTokens: 100,
    outputTokens: 25,
    totalTokens: 125,
    cacheCreationTokens: 0,
    cacheReadTokens: 50,
  },
  sessions: [
    {
      source: "codex",
      sessionId: "s1",
      projectPath: "/tmp/example",
      lastActivityAt: "2026-03-13T10:00:00.000Z",
      inputTokens: 100,
      outputTokens: 25,
      totalTokens: 125,
      cacheCreationTokens: 0,
      cacheReadTokens: 50,
    },
  ],
  dailyTotals: [
    { day: "2026-03-07", inputTokens: 1, outputTokens: 1, totalTokens: 2, cacheCreationTokens: 0, cacheReadTokens: 0 },
    { day: "2026-03-08", inputTokens: 1, outputTokens: 1, totalTokens: 2, cacheCreationTokens: 0, cacheReadTokens: 0 },
    { day: "2026-03-09", inputTokens: 1, outputTokens: 1, totalTokens: 2, cacheCreationTokens: 0, cacheReadTokens: 0 },
    { day: "2026-03-10", inputTokens: 1, outputTokens: 1, totalTokens: 2, cacheCreationTokens: 0, cacheReadTokens: 0 },
    { day: "2026-03-11", inputTokens: 1, outputTokens: 1, totalTokens: 2, cacheCreationTokens: 0, cacheReadTokens: 0 },
    { day: "2026-03-12", inputTokens: 1, outputTokens: 1, totalTokens: 2, cacheCreationTokens: 0, cacheReadTokens: 0 },
    { day: "2026-03-13", inputTokens: 100, outputTokens: 25, totalTokens: 125, cacheCreationTokens: 0, cacheReadTokens: 50 },
  ],
};

const statuses: SourceStatus[] = [
  { source: "codex", status: "supported", detail: "ok" },
  { source: "cursor", status: "missing", detail: "missing" },
];

test("renderTextSummary includes totals and source states", () => {
  const output = renderTextSummary(summary, statuses);
  assert.match(output, /Today total: 125 tokens/);
  assert.match(output, /codex: supported/);
});

test("renderMonitor includes branded TUI sections", () => {
  const output = renderMonitor(summary, statuses, new Date("2026-03-13T11:00:00.000Z"), 120);
  assert.match(output, /TOKSCOPE/);
  assert.match(output, /Recent trend/);
  assert.match(output, /Sessions/);
  assert.match(output, /Sources/);
});

test("renderMonitor keeps source detail readable on narrow terminals", () => {
  const output = renderMonitor(
    summary,
    [
      ...statuses,
      {
        source: "antigravity",
        status: "detected_unsupported",
        detail:
          "Detected Antigravity logs. Recent local activity at 2026-03-13T16:32:31.739Z (streamGenerateContent request). Precise token usage is not exposed locally.",
      },
    ],
    new Date("2026-03-13T11:00:00.000Z"),
    80,
  );

  assert.match(output, /antigravity\s+detected_unsupported/);
  assert.match(output, /Detected Antigravity logs/);
});
