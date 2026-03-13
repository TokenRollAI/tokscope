import path from "node:path";
import { formatTimestamp } from "./time.js";

function formatNumber(value) {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function pad(value, length) {
  return String(value).padEnd(length, " ");
}

function truncate(value, length) {
  const text = String(value);
  if (text.length <= length) {
    return text;
  }

  if (length <= 1) {
    return text.slice(0, length);
  }

  return `${text.slice(0, length - 1)}…`;
}

function shortenProjectPath(projectPath) {
  if (!projectPath || projectPath === "-") {
    return "-";
  }

  const parts = projectPath.split(path.sep).filter(Boolean);
  return parts.slice(-2).join(path.sep);
}

export function renderTextSummary(summary, statuses) {
  const lines = [];
  lines.push(`Today total: ${formatNumber(summary.todayTotals.totalTokens)} tokens`);
  lines.push(
    `Input ${formatNumber(summary.todayTotals.inputTokens)} | Output ${formatNumber(summary.todayTotals.outputTokens)} | Cache create ${formatNumber(summary.todayTotals.cacheCreationTokens)} | Cache read ${formatNumber(summary.todayTotals.cacheReadTokens)}`,
  );
  lines.push("");
  lines.push("Active sessions:");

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
  lines.push("Recent 7 days:");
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

export function renderJsonSummary(summary, statuses) {
  return JSON.stringify({ summary, statuses }, null, 2);
}

export function renderMonitor(summary, statuses, refreshedAt = new Date()) {
  const lines = [];
  lines.push("\x1Bc");
  lines.push("AI Token Monitor");
  lines.push(`Refreshed: ${refreshedAt.toLocaleString()}`);
  lines.push("");
  lines.push(
    `Today: total ${formatNumber(summary.todayTotals.totalTokens)} | input ${formatNumber(summary.todayTotals.inputTokens)} | output ${formatNumber(summary.todayTotals.outputTokens)} | cache create ${formatNumber(summary.todayTotals.cacheCreationTokens)} | cache read ${formatNumber(summary.todayTotals.cacheReadTokens)}`,
  );
  lines.push("");
  lines.push("Sessions");
  lines.push(pad("SOURCE", 10) + pad("PROJECT", 28) + pad("TOTAL", 14) + "LAST ACTIVITY");
  lines.push("-".repeat(88));

  if (summary.sessions.length === 0) {
    lines.push("No supported usage records found yet.");
  } else {
    for (const session of summary.sessions.slice(0, 12)) {
      lines.push(
        pad(session.source, 10) +
          pad(truncate(shortenProjectPath(session.projectPath), 27), 28) +
          pad(formatNumber(session.totalTokens), 14) +
          formatTimestamp(session.lastActivityAt),
      );
    }
  }

  lines.push("");
  lines.push("Recent 7 Days");
  for (const day of summary.dailyTotals) {
    lines.push(
      `${day.day}  total ${pad(formatNumber(day.totalTokens), 12)} input ${pad(formatNumber(day.inputTokens), 12)} output ${formatNumber(day.outputTokens)}`,
    );
  }

  lines.push("");
  lines.push("Sources");
  for (const status of statuses) {
    lines.push(`${pad(status.source, 10)} ${pad(status.status, 22)} ${status.detail}`);
  }

  return `${lines.join("\n")}\n`;
}
