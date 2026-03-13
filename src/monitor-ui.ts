import blessed from "blessed";
import { collectUsage } from "./collector.js";
import { formatTimestamp } from "./time.js";
import type { SourceStatus, UsageSummary } from "./types.js";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value ?? 0);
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

export function buildTrendLines(summary: UsageSummary): string[] {
  return [
    `Recent trend ${makeSparkline(summary.dailyTotals.map((day) => day.totalTokens))}`,
    ...summary.dailyTotals.map(
      (day) =>
        `${day.day}  ${formatNumber(day.totalTokens)} total  in ${formatNumber(day.inputTokens)}  out ${formatNumber(day.outputTokens)}`,
    ),
  ];
}

export function buildSessionTable(summary: UsageSummary): string[][] {
  const rows: string[][] = [["Source", "Project", "Total", "Last activity"]];
  for (const session of summary.sessions.slice(0, 12)) {
    rows.push([
      session.source,
      session.projectPath,
      formatNumber(session.totalTokens),
      formatTimestamp(session.lastActivityAt),
    ]);
  }

  if (rows.length === 1) {
    rows.push(["-", "No supported usage records found yet.", "-", "-"]);
  }

  return rows;
}

export function buildSourceTable(statuses: SourceStatus[]): string[][] {
  const rows: string[][] = [["Source", "Status", "Detail"]];
  for (const status of statuses) {
    rows.push([status.source, status.status, status.detail]);
  }
  return rows;
}

export async function launchMonitor(intervalMs: number): Promise<void> {
  const terminal = process.env.TERM?.includes("ghostty") ? "xterm-256color" : undefined;
  const screen = blessed.screen({
    smartCSR: true,
    fullUnicode: true,
    title: "Tokscope",
    terminal,
  });

  const header = blessed.box({
    parent: screen,
    top: 0,
    left: 0,
    width: "100%",
    height: 3,
    tags: true,
    padding: { left: 1, right: 1 },
    style: {
      fg: "white",
      bg: "blue",
    },
  });

  const todayCard = blessed.box({
    parent: screen,
    top: 3,
    left: 0,
    width: "33%",
    height: 5,
    label: " Today ",
    border: "line",
    padding: { left: 1, right: 1 },
  });

  const ioCard = blessed.box({
    parent: screen,
    top: 3,
    left: "33%",
    width: "34%",
    height: 5,
    label: " Input / Output ",
    border: "line",
    padding: { left: 1, right: 1 },
  });

  const cacheCard = blessed.box({
    parent: screen,
    top: 3,
    left: "67%",
    width: "33%",
    height: 5,
    label: " Cache ",
    border: "line",
    padding: { left: 1, right: 1 },
  });

  const trendBox = blessed.box({
    parent: screen,
    top: 8,
    left: 0,
    width: "100%",
    height: 9,
    label: " Trend ",
    border: "line",
    padding: { left: 1, right: 1 },
    scrollable: true,
    alwaysScroll: true,
    tags: false,
  });

  const sessionsTable = blessed.listtable({
    parent: screen,
    top: 17,
    left: 0,
    width: "100%",
    height: "45%-1",
    label: " Sessions ",
    border: "line",
    padding: { left: 1, right: 1 },
    align: "left",
    tags: false,
    keys: false,
    mouse: false,
    style: {
      header: { bold: true, fg: "cyan" },
      border: { fg: "gray" },
    },
  });

  const sourcesTable = blessed.listtable({
    parent: screen,
    bottom: 1,
    left: 0,
    width: "100%",
    height: "35%",
    label: " Sources ",
    border: "line",
    padding: { left: 1, right: 1 },
    align: "left",
    tags: false,
    keys: false,
    mouse: false,
    style: {
      header: { bold: true, fg: "yellow" },
      border: { fg: "gray" },
    },
  });

  const footer = blessed.box({
    parent: screen,
    bottom: 0,
    left: 0,
    width: "100%",
    height: 1,
    tags: true,
    padding: { left: 1, right: 1 },
    style: {
      fg: "black",
      bg: "white",
    },
    content: "q quit  r refresh  ctrl+c exit",
  });

  let timer: NodeJS.Timeout | null = null;
  let refreshing = false;

  const stop = (code = 0) => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    screen.destroy();
    process.exit(code);
  };

  const refresh = async () => {
    if (refreshing) {
      return;
    }

    refreshing = true;
    try {
      const { summary, statuses } = await collectUsage();

      header.setContent(
        `{bold}TOKSCOPE{/bold}\nRefreshed ${new Date().toLocaleString()}  Interval ${Math.round(intervalMs / 1000)}s`,
      );
      todayCard.setContent(`${formatNumber(summary.todayTotals.totalTokens)} tokens\nAcross supported sources`);
      ioCard.setContent(
        `${formatNumber(summary.todayTotals.inputTokens)} / ${formatNumber(summary.todayTotals.outputTokens)}\nPrompt and completion`,
      );
      cacheCard.setContent(
        `${formatNumber(summary.todayTotals.cacheReadTokens)} cache read\n${formatNumber(summary.todayTotals.cacheCreationTokens)} cache create`,
      );
      trendBox.setContent(buildTrendLines(summary).join("\n"));
      sessionsTable.setData(buildSessionTable(summary));
      sourcesTable.setData(buildSourceTable(statuses));
      screen.render();
    } catch (error) {
      header.setContent(`TOKSCOPE\nRefresh failed at ${new Date().toLocaleString()}`);
      trendBox.setContent(error instanceof Error ? error.stack ?? error.message : String(error));
      screen.render();
    } finally {
      refreshing = false;
    }
  };

  screen.key(["q", "C-c"], () => stop(0));
  screen.key(["r"], () => {
    refresh().catch(() => undefined);
  });
  screen.on("resize", () => {
    screen.render();
  });

  process.on("SIGINT", () => stop(0));
  process.on("SIGTERM", () => stop(0));

  await refresh();
  timer = setInterval(() => {
    refresh().catch(() => undefined);
  }, intervalMs);
}
