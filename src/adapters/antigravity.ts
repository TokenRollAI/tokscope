import fs from "node:fs/promises";
import path from "node:path";
import { getAppPaths } from "../paths.js";
import { pathExists, walkFiles } from "../fs-utils.js";
import type { Adapter, AppPaths, SourceStatus } from "../types.js";

interface AntigravityQuotaSnapshot {
  filePath: string;
  mtimeMs: number;
  remainingFraction: number;
}

interface AntigravityScanState {
  latestQuotaSnapshot?: {
    filePath: string;
    remainingFraction: number;
    observedAt: string;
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

export class AntigravityAdapter implements Adapter<AntigravityScanState> {
  readonly source = "antigravity" as const;

  constructor(private readonly paths: AppPaths = getAppPaths()) {}

  async discover(): Promise<SourceStatus> {
    const hasInstall =
      (await pathExists(this.paths.antigravityDir)) ||
      (await pathExists(this.paths.antigravityAppSupportDir)) ||
      (await pathExists(this.paths.antigravityGeminiDir));
    const snapshot = await getLatestRemainingFractionSnapshot(this.paths.antigravityCrashpadDir);

    return {
      source: this.source,
      status: hasInstall ? "detected_unsupported" : "missing",
      detail: hasInstall
        ? snapshot
          ? `Detected Antigravity. Experimental quota snapshot found with remainingFraction=${snapshot.remainingFraction}. Precise token usage is not exposed locally.`
          : "Detected Antigravity install and logs, but no precise token usage source was found locally."
        : "No Antigravity installation data found.",
    };
  }

  async scan(previousState: AntigravityScanState = {}) {
    const snapshot = await getLatestRemainingFractionSnapshot(this.paths.antigravityCrashpadDir);

    return {
      source: this.source,
      events: [],
      nextState: snapshot
        ? {
            ...previousState,
            latestQuotaSnapshot: {
              filePath: path.basename(snapshot.filePath),
              remainingFraction: snapshot.remainingFraction,
              observedAt: new Date(snapshot.mtimeMs).toISOString(),
            },
          }
        : previousState,
      status: await this.discover(),
    };
  }
}

export const antigravityInternals = {
  extractRemainingFraction,
};
