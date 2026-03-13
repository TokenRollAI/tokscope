#!/usr/bin/env node
import { collectUsage, getSourceStatuses } from "./collector.js";
import { renderJsonSummary, renderMonitor, renderTextSummary } from "./render.js";

async function runScan(args) {
  const json = args.includes("--json");
  const { summary, statuses } = await collectUsage();
  process.stdout.write(json ? `${renderJsonSummary(summary, statuses)}\n` : `${renderTextSummary(summary, statuses)}\n`);
}

async function runSources() {
  const statuses = await getSourceStatuses();
  for (const status of statuses) {
    process.stdout.write(`${status.source}\t${status.status}\t${status.detail}\n`);
  }
}

async function runMonitor() {
  const refresh = async () => {
    const { summary, statuses } = await collectUsage();
    process.stdout.write(renderMonitor(summary, statuses, new Date()));
  };

  await refresh();
  const timer = setInterval(() => {
    refresh().catch((error) => {
      process.stderr.write(`${error.stack ?? error.message}\n`);
    });
  }, 5000);

  process.on("SIGINT", () => {
    clearInterval(timer);
    process.stdout.write("\n");
    process.exit(0);
  });
}

function printHelp() {
  process.stdout.write(`Usage: ai-token <command> [options]

Commands:
  monitor        Start terminal monitor
  scan [--json]  Run one scan and print summary
  sources        List source status
`);
}

async function main() {
  const [command, ...args] = process.argv.slice(2);

  switch (command) {
    case "monitor":
      await runMonitor();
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

main().catch((error) => {
  process.stderr.write(`${error.stack ?? error.message}\n`);
  process.exit(1);
});
