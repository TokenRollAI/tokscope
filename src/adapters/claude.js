import fs from "node:fs/promises";
import path from "node:path";
import { walkFiles, pathExists } from "../fs-utils.js";
import { getAppPaths } from "../paths.js";

function parseUsageRecord(line, filePath) {
  if (!line.trim()) {
    return null;
  }

  let record;

  try {
    record = JSON.parse(line);
  } catch {
    return null;
  }

  const usage = record?.message?.usage;
  if (!usage || typeof usage !== "object") {
    return null;
  }

  const inputTokens = Number(usage.input_tokens ?? usage.prompt_tokens ?? 0);
  const outputTokens = Number(usage.output_tokens ?? usage.completion_tokens ?? 0);
  const totalTokens = Number(
    usage.total_tokens ?? usage.totalTokens ?? inputTokens + outputTokens,
  );
  const cacheCreationTokens = Number(usage.cache_creation_input_tokens ?? 0);
  const cacheReadTokens = Number(usage.cache_read_input_tokens ?? 0);
  const timestamp = record.timestamp ?? null;
  const sessionId = record.sessionId ?? record.session_id ?? path.basename(filePath, ".jsonl");
  const projectPath = record.cwd ?? decodeProjectPath(filePath);

  if (!Number.isFinite(totalTokens) || totalTokens <= 0) {
    return null;
  }

  return {
    source: "claude",
    sessionId,
    projectPath,
    timestamp,
    inputTokens: Number.isFinite(inputTokens) ? inputTokens : 0,
    outputTokens: Number.isFinite(outputTokens) ? outputTokens : 0,
    totalTokens,
    cacheCreationTokens: Number.isFinite(cacheCreationTokens) ? cacheCreationTokens : 0,
    cacheReadTokens: Number.isFinite(cacheReadTokens) ? cacheReadTokens : 0,
  };
}

function decodeProjectPath(filePath) {
  const parentDir = path.basename(path.dirname(filePath));
  if (!parentDir.startsWith("-Users-")) {
    return parentDir;
  }

  return parentDir.slice(1).replaceAll("-", "/");
}

export class ClaudeAdapter {
  constructor(paths = getAppPaths()) {
    this.paths = paths;
    this.source = "claude";
  }

  async discover() {
    const exists = await pathExists(this.paths.claudeProjectsDir);
    return {
      source: this.source,
      status: exists ? "supported" : "missing",
      detail: exists
        ? "Found Claude project transcripts with token usage fields."
        : "No ~/.claude/projects directory found.",
    };
  }

  async scan(previousState = {}) {
    const exists = await pathExists(this.paths.claudeProjectsDir);
    if (!exists) {
      return {
        source: this.source,
        events: [],
        nextState: previousState,
        status: {
          source: this.source,
          status: "missing",
          detail: "No ~/.claude/projects directory found.",
        },
      };
    }

    const files = await walkFiles(
      this.paths.claudeProjectsDir,
      (filePath) => filePath.endsWith(".jsonl"),
    );

    const offsets = { ...(previousState.offsets ?? {}) };
    const events = [];

    for (const filePath of files) {
      const raw = await fs.readFile(filePath, "utf8");
      const lines = raw.split("\n");
      const startIndex = Math.min(offsets[filePath] ?? 0, lines.length);

      for (let index = startIndex; index < lines.length; index += 1) {
        const event = parseUsageRecord(lines[index], filePath);
        if (event) {
          events.push(event);
        }
      }

      offsets[filePath] = lines.length;
    }

    return {
      source: this.source,
      events,
      nextState: { offsets },
      status: {
        source: this.source,
        status: "supported",
        detail: `Scanned ${files.length} Claude transcript files.`,
      },
    };
  }
}

export const claudeInternals = {
  parseUsageRecord,
  decodeProjectPath,
};
