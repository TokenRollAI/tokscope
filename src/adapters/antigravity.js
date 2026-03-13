import fs from "node:fs/promises";
import path from "node:path";
import { getAppPaths } from "../paths.js";
import { pathExists, walkFiles } from "../fs-utils.js";

function extractRemainingFraction(raw) {
  const match = raw.match(/"remainingFraction"\s*:\s*([0-9.]+)/);
  if (!match) {
    return null;
  }

  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

async function getLatestRemainingFractionSnapshot(crashpadDir) {
  const exists = await pathExists(crashpadDir);
  if (!exists) {
    return null;
  }

  const files = await walkFiles(crashpadDir, () => true);
  if (files.length === 0) {
    return null;
  }

  let latestSnapshot = null;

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

export class AntigravityAdapter {
  constructor(paths = getAppPaths()) {
    this.paths = paths;
    this.source = "antigravity";
  }

  async discover() {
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

  async scan(previousState = {}) {
    const status = await this.discover();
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
      status,
    };
  }
}

export const antigravityInternals = {
  extractRemainingFraction,
};
