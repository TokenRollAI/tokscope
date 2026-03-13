import fs from "node:fs/promises";
import path from "node:path";
import { getAppPaths } from "../paths.js";
import { pathExists, walkFiles } from "../fs-utils.js";
import type { Adapter, AdapterScanResult, AppPaths, SourceStatus } from "../types.js";

interface AntigravityQuotaSnapshot {
  filePath: string;
  mtimeMs: number;
  remainingFraction: number;
}

interface AntigravityLogActivity {
  filePath: string;
  timestamp: string;
  mtimeMs: number;
  kind: "stream" | "planner" | "capacity_error" | "load_code_assist";
  detail: string;
}

interface AntigravityScanState {
  latestQuotaSnapshot?: {
    filePath: string;
    remainingFraction: number;
    observedAt: string;
  };
  latestLogActivity?: {
    filePath: string;
    timestamp: string;
    kind: AntigravityLogActivity["kind"];
    detail: string;
  };
}

function extractRemainingFraction(raw: string): number | null {
  const match = raw.match(/"remainingFraction"\s*:\s*([0-9.]+)/);
  if (!match) {
    return null;
  }

  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function parseLogTimestamp(raw: string): string | null {
  const match = raw.match(/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3})/);
  const timestamp = match?.[1];
  if (!timestamp) {
    return null;
  }

  const iso = timestamp.replace(" ", "T");
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function extractLogActivities(raw: string): Omit<AntigravityLogActivity, "filePath" | "mtimeMs">[] {
  const activities: Omit<AntigravityLogActivity, "filePath" | "mtimeMs">[] = [];
  const lines = raw.split(/\r?\n/);

  for (const line of lines) {
    const timestamp = parseLogTimestamp(line);
    if (!timestamp) {
      continue;
    }

    const streamMatch = line.match(/streamGenerateContent\?alt=sse/);
    if (streamMatch) {
      activities.push({
        timestamp,
        kind: "stream",
        detail: "streamGenerateContent request",
      });
      continue;
    }

    const plannerMatch = line.match(/Requesting planner with (\d+) chat messages .* model ([^ ]+)/);
    if (plannerMatch) {
      activities.push({
        timestamp,
        kind: "planner",
        detail: `planner request (${plannerMatch[1]} messages, model ${plannerMatch[2]})`,
      });
      continue;
    }

    const loadCodeAssistMatch = line.match(/loadCodeAssist/);
    if (loadCodeAssistMatch) {
      activities.push({
        timestamp,
        kind: "load_code_assist",
        detail: "loadCodeAssist activity",
      });
      continue;
    }

    const capacityMatch = line.match(/No capacity available for model ([^ ]+)/);
    if (capacityMatch) {
      activities.push({
        timestamp,
        kind: "capacity_error",
        detail: `capacity error for model ${capacityMatch[1]}`,
      });
    }
  }

  return activities;
}

async function getLatestRemainingFractionSnapshot(
  crashpadDir: string,
): Promise<AntigravityQuotaSnapshot | null> {
  const exists = await pathExists(crashpadDir);
  if (!exists) {
    return null;
  }

  const files = await walkFiles(crashpadDir, () => true);
  if (files.length === 0) {
    return null;
  }

  let latestSnapshot: AntigravityQuotaSnapshot | null = null;

  for (const filePath of files) {
    const stats = await fs.stat(filePath);
    const raw = await fs.readFile(filePath, "utf8").catch(() => "");
    const remainingFraction = extractRemainingFraction(raw);

    if (remainingFraction === null) {
      continue;
    }

    if (!latestSnapshot || stats.mtimeMs > latestSnapshot.mtimeMs) {
      latestSnapshot = {
        filePath,
        mtimeMs: stats.mtimeMs,
        remainingFraction,
      };
    }
  }

  return latestSnapshot;
}

async function getLatestLogActivity(logsDir: string): Promise<AntigravityLogActivity | null> {
  const exists = await pathExists(logsDir);
  if (!exists) {
    return null;
  }

  const files = await walkFiles(logsDir, (filePath) => path.basename(filePath) === "Antigravity.log");
  if (files.length === 0) {
    return null;
  }

  let latestActivity: AntigravityLogActivity | null = null;

  for (const filePath of files) {
    const stats = await fs.stat(filePath).catch(() => null);
    if (!stats) {
      continue;
    }

    const raw = await fs.readFile(filePath, "utf8").catch(() => "");
    const activities = extractLogActivities(raw);
    for (const activity of activities) {
      const candidate: AntigravityLogActivity = {
        ...activity,
        filePath,
        mtimeMs: stats.mtimeMs,
      };

      if (
        !latestActivity ||
        new Date(candidate.timestamp).getTime() > new Date(latestActivity.timestamp).getTime()
      ) {
        latestActivity = candidate;
      }
    }
  }

  return latestActivity;
}

function buildDiscoverDetail(
  hasInstall: boolean,
  logActivity: AntigravityLogActivity | null,
  snapshot: AntigravityQuotaSnapshot | null,
): string {
  if (!hasInstall) {
    return "No Antigravity installation data found.";
  }

  if (logActivity) {
    return `Detected Antigravity logs. Recent local activity at ${logActivity.timestamp} (${logActivity.detail}). Precise token usage is not exposed locally.`;
  }

  if (snapshot) {
    return `Detected Antigravity. Legacy quota snapshot found with remainingFraction=${snapshot.remainingFraction}. Precise token usage is not exposed locally.`;
  }

  return "Detected Antigravity install and logs, but no precise token usage source was found locally.";
}

function createStatus(
  source: "antigravity",
  hasInstall: boolean,
  logActivity: AntigravityLogActivity | null,
  snapshot: AntigravityQuotaSnapshot | null,
): SourceStatus {
  return {
    source,
    status: hasInstall ? "detected_unsupported" : "missing",
    detail: buildDiscoverDetail(hasInstall, logActivity, snapshot),
  };
}

export class AntigravityAdapter implements Adapter<AntigravityScanState> {
  readonly source = "antigravity" as const;

  constructor(private readonly paths: AppPaths = getAppPaths()) {}

  async discover(): Promise<SourceStatus> {
    const hasInstall =
      (await pathExists(this.paths.antigravityDir)) ||
      (await pathExists(this.paths.antigravityAppSupportDir)) ||
      (await pathExists(this.paths.antigravityGeminiDir));
    const logActivity = await getLatestLogActivity(this.paths.antigravityLogsDir);
    const snapshot = await getLatestRemainingFractionSnapshot(this.paths.antigravityCrashpadDir);

    return createStatus(this.source, hasInstall, logActivity, snapshot);
  }

  async scan(previousState: AntigravityScanState = {}): Promise<AdapterScanResult<AntigravityScanState>> {
    const hasInstall =
      (await pathExists(this.paths.antigravityDir)) ||
      (await pathExists(this.paths.antigravityAppSupportDir)) ||
      (await pathExists(this.paths.antigravityGeminiDir));
    const logActivity = await getLatestLogActivity(this.paths.antigravityLogsDir);
    const snapshot = await getLatestRemainingFractionSnapshot(this.paths.antigravityCrashpadDir);

    return {
      source: this.source,
      events: [],
      nextState: {
        ...previousState,
        ...(snapshot
          ? {
              latestQuotaSnapshot: {
                filePath: path.basename(snapshot.filePath),
                remainingFraction: snapshot.remainingFraction,
                observedAt: new Date(snapshot.mtimeMs).toISOString(),
              },
            }
          : {}),
        ...(logActivity
          ? {
              latestLogActivity: {
                filePath: path.relative(this.paths.antigravityLogsDir, logActivity.filePath),
                timestamp: logActivity.timestamp,
                kind: logActivity.kind,
                detail: logActivity.detail,
              },
            }
          : {}),
      },
      status: createStatus(this.source, hasInstall, logActivity, snapshot),
    };
  }
}

export const antigravityInternals = {
  extractRemainingFraction,
  extractLogActivities,
  buildDiscoverDetail,
};
