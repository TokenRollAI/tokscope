import path from "node:path";
import { formatTimestamp } from "./time.js";
import type { SourceStatus, UsageSummary } from "./types.js";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function shortenProjectPath(projectPath: string): string {
  if (!projectPath || projectPath === "-") {
    return "-";
  }

  const parts = projectPath.split(path.sep).filter(Boolean);
  return parts.slice(-2).join(path.sep);
}

function makeSparkline(values: number[]): string {
  const glyphs = "▁▂▃▄▅▆▇█";
  const max = Math.max(...values, 1);
  return values
    .map((value) => {
      const index = Math.min(
        glyphs.length - 1,
        Math.round((value / max) * (glyphs.length - 1)),
      );
      return glyphs[index] ?? glyphs[0];
    })
    .join("");
}

export function renderTextSummary(summary: UsageSummary, statuses: SourceStatus[]): string {
  const lines = [];
  lines.push(`Today total: ${formatNumber(summary.todayTotals.totalTokens)} tokens`);
  lines.push(
    `Input ${formatNumber(summary.todayTotals.inputTokens)} | Output ${formatNumber(summary.todayTotals.outputTokens)} | Cache create ${formatNumber(summary.todayTotals.cacheCreationTokens)} | Cache read ${formatNumber(summary.todayTotals.cacheReadTokens)}`,
  );
  lines.push("");
  lines.push("Top sessions:");

  if (summary.sessions.length === 0) {
    lines.push("  - none");
  } else {
    for (const session of summary.sessions.slice(0, 10)) {
      lines.push(
        `  - ${session.source} ${session.sessionId} ${shortenProjectPath(session.projectPath)} total=${formatNumber(session.totalTokens)} last=${formatTimestamp(session.lastActivityAt)}`,
      );
    }
  }

  lines.push("");
  lines.push(`Recent 7 days: ${makeSparkline(summary.dailyTotals.map((day) => day.totalTokens))}`);
  for (const day of summary.dailyTotals) {
    lines.push(`  - ${day.day} ${formatNumber(day.totalTokens)} tokens`);
  }

  lines.push("");
  lines.push("Sources:");
  for (const status of statuses) {
    lines.push(`  - ${status.source}: ${status.status} (${status.detail})`);
  }

  return lines.join("\n");
}

export function renderJsonSummary(summary: UsageSummary, statuses: SourceStatus[]): string {
  return JSON.stringify({ summary, statuses }, null, 2);
}
