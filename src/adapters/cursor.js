import { getAppPaths } from "../paths.js";
import { pathExists } from "../fs-utils.js";

export class CursorAdapter {
  constructor(paths = getAppPaths()) {
    this.paths = paths;
    this.source = "cursor";
  }

  async discover() {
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
          ? "Detected Cursor data directory, but local precise token usage parsing is not implemented."
          : "No Cursor application support directory found.",
    };
  }

  async scan(previousState = {}) {
    const status = await this.discover();
    return {
      source: this.source,
      events: [],
      nextState: previousState,
      status,
    };
  }
}
