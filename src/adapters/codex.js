import { getAppPaths } from "../paths.js";
import { pathExists } from "../fs-utils.js";

export class CodexAdapter {
  constructor(paths = getAppPaths()) {
    this.paths = paths;
    this.source = "codex";
  }

  async discover() {
    const hasDir = await pathExists(this.paths.codexDir);

    return {
      source: this.source,
      status: hasDir ? "detected_unsupported" : "missing",
      detail: hasDir
        ? "Detected ~/.codex, but no precise token usage source is implemented yet."
        : "No ~/.codex directory found.",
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
