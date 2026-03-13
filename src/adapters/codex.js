import fs from "node:fs/promises";
import path from "node:path";
import { getAppPaths } from "../paths.js";
import { pathExists, walkFiles } from "../fs-utils.js";

function parseSessionMeta(line, filePath) {
  if (!line.trim()) {
    return null;
  }

  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return null;
  }

  if (record?.type !== "session_meta") {
    return null;
  }

  const payload = record.payload ?? {};
  return {
    sessionId: payload.id ?? path.basename(filePath, ".jsonl"),
    projectPath: payload.cwd ?? "-",
  };
}

function parseTokenEvent(line, sessionMeta, filePath) {
  if (!line.trim()) {
    return null;
  }

  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return null;
  }

  if (record?.type !== "event_msg" || record?.payload?.type !== "token_count") {
    return null;
  }

  const usage =
    record.payload.info?.last_token_usage ??
    record.payload.info?.total_token_usage ??
    null;

  if (!usage || typeof usage !== "object") {
    return null;
  }

  const inputTokens = Number(usage.input_tokens ?? 0);
  const outputTokens = Number(usage.output_tokens ?? 0);
  const totalTokens = Number(usage.total_tokens ?? inputTokens + outputTokens);
  const cachedInputTokens = Number(usage.cached_input_tokens ?? 0);

  if (!Number.isFinite(totalTokens) || totalTokens <= 0) {
    return null;
  }

  return {
    source: "codex",
    sessionId: sessionMeta?.sessionId ?? path.basename(filePath, ".jsonl"),
    projectPath: sessionMeta?.projectPath ?? "-",
    timestamp: record.timestamp ?? null,
    inputTokens: Number.isFinite(inputTokens) ? inputTokens : 0,
    outputTokens: Number.isFinite(outputTokens) ? outputTokens : 0,
    totalTokens,
    cacheCreationTokens: 0,
    cacheReadTokens: Number.isFinite(cachedInputTokens) ? cachedInputTokens : 0,
  };
}

export class CodexAdapter {
  constructor(paths = getAppPaths()) {
    this.paths = paths;
    this.source = "codex";
  }

  async discover() {
    const hasSessionsDir = await pathExists(this.paths.codexSessionsDir);
    const hasDir = hasSessionsDir || (await pathExists(this.paths.codexDir));

    return {
      source: this.source,
      status: hasSessionsDir ? "supported" : hasDir ? "detected_unsupported" : "missing",
      detail: hasSessionsDir
        ? "Found ~/.codex/sessions JSONL files with token_count events."
        : hasDir
          ? "Detected ~/.codex, but no session transcripts were found."
        : "No ~/.codex directory found.",
    };
  }

  async scan(previousState = {}) {
    const sessionsDirExists = await pathExists(this.paths.codexSessionsDir);
    if (!sessionsDirExists) {
      const status = await this.discover();
      return {
        source: this.source,
        events: [],
        nextState: previousState,
        status,
      };
    }

    const files = await walkFiles(
      this.paths.codexSessionsDir,
      (filePath) => filePath.endsWith(".jsonl"),
    );
    const offsets = { ...(previousState.offsets ?? {}) };
    const fileMeta = { ...(previousState.fileMeta ?? {}) };
    const events = [];

    for (const filePath of files) {
      const raw = await fs.readFile(filePath, "utf8");
      const lines = raw.split("\n");
      let meta = fileMeta[filePath] ?? null;

      if (!meta && lines.length > 0) {
        meta = parseSessionMeta(lines[0], filePath);
        if (meta) {
          fileMeta[filePath] = meta;
        }
      }

      const startIndex = Math.min(offsets[filePath] ?? 0, lines.length);
      for (let index = startIndex; index < lines.length; index += 1) {
        if (!meta) {
          const nextMeta = parseSessionMeta(lines[index], filePath);
          if (nextMeta) {
            meta = nextMeta;
            fileMeta[filePath] = nextMeta;
            continue;
          }
        }

        const event = parseTokenEvent(lines[index], meta, filePath);
        if (event) {
          events.push(event);
        }
      }

      offsets[filePath] = lines.length;
    }

    const status = {
      source: this.source,
      status: "supported",
      detail: `Scanned ${files.length} Codex session files.`,
    };

    return {
      source: this.source,
      events,
      nextState: {
        offsets,
        fileMeta,
      },
      status,
    };
  }
}

export const codexInternals = {
  parseSessionMeta,
  parseTokenEvent,
};
