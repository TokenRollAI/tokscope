import { getAppPaths } from "../paths.js";
import { pathExists } from "../fs-utils.js";
import type { Adapter, AppPaths, SourceStatus } from "../types.js";

interface CursorScanState {
  lastProbeAt?: string;
}

export class CursorAdapter implements Adapter<CursorScanState> {
  readonly source = "cursor" as const;

  constructor(private readonly paths: AppPaths = getAppPaths()) {}

  async discover(): Promise<SourceStatus> {
    const hasDir = await pathExists(this.paths.cursorDir);
    const hasApiConfig = Boolean(
      process.env.CURSOR_USAGE_URL || process.env.CURSOR_USAGE_FILE || process.env.CURSOR_API_KEY,
    );

    return {
      source: this.source,
      status: hasApiConfig ? "detected_unsupported" : hasDir ? "detected_unsupported" : "missing",
      detail: hasApiConfig
        ? "Cursor support needs a configured usage export or Admin API wiring; local precise token parsing is not implemented."
        : hasDir
          ? "Detected Cursor data directory, but local precise token parsing is not implemented."
          : "No Cursor application support directory found.",
    };
  }

  async scan(previousState: CursorScanState = {}) {
    return {
      source: this.source,
      events: [],
      nextState: {
        ...previousState,
        lastProbeAt: new Date().toISOString(),
      },
      status: await this.discover(),
    };
  }
}
