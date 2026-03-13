import path from "node:path";
import { formatTimestamp } from "./time.js";
import type { DaySummary, SessionSummary, SourceStatus, UsageSummary } from "./types.js";

const COLORS = {
  reset: "\u001B[0m",
  dim: "\u001B[2m",
  bold: "\u001B[1m",
  cyan: "\u001B[36m",
  green: "\u001B[32m",
  yellow: "\u001B[33m",
  red: "\u001B[31m",
  magenta: "\u001B[35m",
  blue: "\u001B[34m",
  gray: "\u001B[90m",
  white: "\u001B[97m",
  bgBlue: "\u001B[44m",
} as const;

const ANSI_PATTERN = /\u001B\[[0-9;?]*[ -/]*[@-~]/g;

function color(text: string, ...tokens: string[]): string {
  return `${tokens.join("")}${text}${COLORS.reset}`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
}

function pad(value: string, length: number): string {
  return value.padEnd(length, " ");
}

function padStart(value: string, length: number): string {
  return value.padStart(length, " ");
}

function stripAnsi(value: string): string {
  return value.replace(ANSI_PATTERN, "");
}

function visibleLength(value: string): number {
  return stripAnsi(value).length;
}

function truncateVisible(value: string, length: number): string {
  const plain = stripAnsi(value);
  return truncate(plain, length);
}

function fitVisible(value: string, length: number, align: "left" | "right" = "left"): string {
  const plain = truncateVisible(value, length);
  return align === "right" ? padStart(plain, length) : pad(plain, length);
}

function truncate(value: string, length: number): string {
  if (value.length <= length) {
    return value;
  }

  if (length <= 1) {
    return value.slice(0, length);
  }

  return `${value.slice(0, length - 1)}…`;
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

function renderCard(title: string, value: string, note: string, width: number): string[] {
  const innerWidth = Math.max(width - 2, 10);
  const top = `┌${"─".repeat(innerWidth)}┐`;
  const bottom = `└${"─".repeat(innerWidth)}┘`;
  const contentWidth = innerWidth - 1;
  const titleLine = `│ ${color(fitVisible(title, contentWidth), COLORS.dim)}│`;
  const valueLine = `│ ${color(fitVisible(value, contentWidth), COLORS.bold, COLORS.white)}│`;
  const noteLine = `│ ${fitVisible(note, contentWidth)}│`;
  return [top, titleLine, valueLine, noteLine, bottom];
}

function mergeColumns(columns: string[][]): string[] {
  const maxHeight = Math.max(...columns.map((column) => column.length));
  const result: string[] = [];

  for (let row = 0; row < maxHeight; row += 1) {
    result.push(columns.map((column) => column[row] ?? " ".repeat(column[0]?.length ?? 0)).join("  "));
  }

  return result;
}

function sessionAccent(source: SessionSummary["source"]): string {
  switch (source) {
    case "codex":
      return COLORS.cyan;
    case "claude":
      return COLORS.magenta;
    case "cursor":
      return COLORS.yellow;
    case "antigravity":
      return COLORS.blue;
  }
}

function renderSessionRow(session: SessionSummary, width: number): string {
  const sourceWidth = 7;
  const totalWidth = 14;
  const lastWidth = Math.min(24, Math.max(16, width - 52));
  const projectWidth = Math.max(12, width - sourceWidth - totalWidth - lastWidth - 3);
  const source = color(fitVisible(session.source.toUpperCase(), sourceWidth), sessionAccent(session.source), COLORS.bold);
  const project = fitVisible(shortenProjectPath(session.projectPath), projectWidth);
  const total = fitVisible(formatNumber(session.totalTokens), totalWidth, "right");
  const last = fitVisible(formatTimestamp(session.lastActivityAt), lastWidth);
  return `${source} ${project} ${color(total, COLORS.white)} ${color(last, COLORS.dim)}`;
}

function statusGlyph(status: SourceStatus["status"]): string {
  switch (status) {
    case "supported":
      return color("●", COLORS.green);
    case "detected_unsupported":
      return color("●", COLORS.yellow);
    case "missing":
      return color("●", COLORS.gray);
  }
}

function renderDayRow(day: DaySummary): string {
  return `${day.day}  ${pad(formatNumber(day.totalTokens), 12)}  in ${pad(formatNumber(day.inputTokens), 12)}  out ${pad(formatNumber(day.outputTokens), 12)}`;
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

export function renderMonitor(
  summary: UsageSummary,
  statuses: SourceStatus[],
  refreshedAt: Date = new Date(),
  terminalWidth: number = process.stdout.columns ?? 120,
): string {
  const width = Math.max(terminalWidth, 96);
  const cardWidth = Math.floor((width - 6) / 3);
  const tableWidth = Math.min(width, 100);
  const cards = mergeColumns([
    renderCard("Today total", `${formatNumber(summary.todayTotals.totalTokens)} tokens`, "Across supported sources", cardWidth),
    renderCard("Input / Output", `${formatNumber(summary.todayTotals.inputTokens)} / ${formatNumber(summary.todayTotals.outputTokens)}`, "Prompt and completion", cardWidth),
    renderCard("Cache read", `${formatNumber(summary.todayTotals.cacheReadTokens)}`, "Reused cached input tokens", cardWidth),
  ]);

  const lines: string[] = [];
  lines.push("\u001B[?1049h\u001B[H\u001B[2J\u001B[?25l");
  lines.push(color("TOKSCOPE", COLORS.bold, COLORS.cyan));
  lines.push(
    `${color("Refreshed", COLORS.dim)} ${refreshedAt.toLocaleString()}  ${color("Hints", COLORS.dim)} q quit • r refresh • ctrl+c exit`,
  );
  lines.push("");
  lines.push(...cards);
  lines.push("");
  lines.push(`${color("Recent trend", COLORS.bold)}  ${makeSparkline(summary.dailyTotals.map((day) => day.totalTokens))}`);
  for (const day of summary.dailyTotals) {
    lines.push(renderDayRow(day));
  }
  lines.push("");
  lines.push(color("Sessions", COLORS.bold));
  lines.push(color(fitVisible("SOURCE  PROJECT                              TOTAL          LAST ACTIVITY", tableWidth), COLORS.dim));
  lines.push(color("─".repeat(tableWidth), COLORS.gray));

  if (summary.sessions.length === 0) {
    lines.push("No supported usage records found yet.");
  } else {
    for (const session of summary.sessions.slice(0, 12)) {
      lines.push(renderSessionRow(session, tableWidth));
    }
  }

  lines.push("");
  lines.push(color("Sources", COLORS.bold));
  for (const status of statuses) {
    const sourceWidth = 12;
    const stateWidth = 22;
    const detailWidth = Math.max(12, width - sourceWidth - stateWidth - 4);
    lines.push(
      `${statusGlyph(status.status)} ${fitVisible(status.source, sourceWidth)} ${fitVisible(status.status, stateWidth)} ${fitVisible(status.detail, detailWidth)}`,
    );
  }

  lines.push(COLORS.reset);
  return `${lines.join("\n")}\n`;
}

export function renderMonitorCleanup(): string {
  return "\u001B[?25h\u001B[?1049l";
}
