#!/usr/bin/env node
import readline from "node:readline";
import { collectUsage, getSourceStatuses } from "./collector.js";
import { renderJsonSummary, renderMonitor, renderMonitorCleanup, renderTextSummary } from "./render.js";

async function runScan(args: string[]): Promise<void> {
  const json = args.includes("--json");
  const { summary, statuses } = await collectUsage();
  process.stdout.write(json ? `${renderJsonSummary(summary, statuses)}\n` : `${renderTextSummary(summary, statuses)}\n`);
}

async function runSources(): Promise<void> {
  const statuses = await getSourceStatuses();
  for (const status of statuses) {
    process.stdout.write(`${status.source}\t${status.status}\t${status.detail}\n`);
  }
}

async function runMonitor(args: string[]): Promise<void> {
  const intervalSeconds = Number(args[0] ?? "5");
  const intervalMs = Number.isFinite(intervalSeconds) && intervalSeconds > 0 ? intervalSeconds * 1000 : 5000;

  const refresh = async () => {
    const { summary, statuses } = await collectUsage();
    process.stdout.write(renderMonitor(summary, statuses, new Date(), process.stdout.columns ?? 120));
  };

  const cleanup = () => {
    process.stdout.write(renderMonitorCleanup());
  };

  const exit = (code = 0) => {
    clearInterval(timer);
    cleanup();
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(false);
    }
    process.stdin.pause();
    process.exit(code);
  };

  await refresh();

  const timer = setInterval(() => {
    refresh().catch((error: unknown) => {
      cleanup();
      process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
    });
  }, intervalMs);

  if (process.stdin.isTTY) {
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on("keypress", (_, key) => {
      if (key.name === "q" || (key.ctrl && key.name === "c")) {
        exit(0);
        return;
      }

      if (key.name === "r") {
        refresh().catch((error: unknown) => {
          cleanup();
          process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
        });
      }
    });
  }

  process.on("SIGINT", () => exit(0));
  process.on("SIGTERM", () => exit(0));
}

function printHelp(): void {
  process.stdout.write(`Tokscope

Usage:
  tokscope monitor [intervalSeconds]
  tokscope scan [--json]
  tokscope sources

Examples:
  npx tokscope monitor
  npx tokscope scan --json
  npx tokscope sources
`);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);

  switch (command) {
    case "monitor":
      await runMonitor(args);
      break;
    case "scan":
      await runScan(args);
      break;
    case "sources":
      await runSources();
      break;
    case "-h":
    case "--help":
    case undefined:
      printHelp();
      break;
    default:
      process.stderr.write(`Unknown command: ${command}\n`);
      printHelp();
      process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exit(1);
});
