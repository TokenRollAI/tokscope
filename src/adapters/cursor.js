import { getAppPaths } from "../paths.js";
import { pathExists } from "../fs-utils.js";

export class CursorAdapter {
  constructor(paths = getAppPaths()) {
    this.paths = paths;
    this.source = "cursor";
  }

  async discover() {
    const hasDir = await pathExists(this.paths.cursorDir);

    return {
      source: this.source,
      status: hasDir ? "detected_unsupported" : "missing",
      detail: hasDir
        ? "Detected Cursor data directory, but no precise token usage source is implemented yet."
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
