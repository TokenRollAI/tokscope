import fs from "node:fs/promises";
import path from "node:path";
import { getAppPaths } from "../paths.js";
import { pathExists, walkFiles } from "../fs-utils.js";
import type { Adapter, AdapterScanResult, AppPaths, SourceStatus, UsageEvent } from "../types.js";

interface CodexSessionMetaPayload {
  id?: string;
  cwd?: string;
}

interface CodexUsage {
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  cached_input_tokens?: number;
}

interface CodexScanState {
  offsets?: Record<string, number>;
  fileMeta?: Record<string, { sessionId: string; projectPath: string }>;
}

function parseSessionMeta(
  line: string,
  filePath: string,
): { sessionId: string; projectPath: string } | null {
  if (!line.trim()) {
    return null;
  }

  let record: Record<string, unknown>;
  try {
    record = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return null;
  }

  if (record.type !== "session_meta") {
    return null;
  }

  const payload = (record.payload as CodexSessionMetaPayload | undefined) ?? {};
  return {
    sessionId: payload.id ?? path.basename(filePath, ".jsonl"),
    projectPath: payload.cwd ?? "-",
  };
}

function parseTokenEvent(
  line: string,
  sessionMeta: { sessionId: string; projectPath: string } | null,
  filePath: string,
): UsageEvent | null {
  if (!line.trim()) {
    return null;
  }

  let record: Record<string, unknown>;
  try {
    record = JSON.parse(line) as Record<string, unknown>;
  } catch {
    return null;
  }

  const payload = record.payload as
    | {
        type?: string;
        info?: {
          last_token_usage?: CodexUsage;
          total_token_usage?: CodexUsage;
        };
      }
    | undefined;

  if (record.type !== "event_msg" || payload?.type !== "token_count") {
    return null;
  }

  const usage = payload.info?.last_token_usage ?? payload.info?.total_token_usage ?? null;
  if (!usage) {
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
    timestamp: typeof record.timestamp === "string" ? record.timestamp : null,
    inputTokens: Number.isFinite(inputTokens) ? inputTokens : 0,
    outputTokens: Number.isFinite(outputTokens) ? outputTokens : 0,
    totalTokens,
    cacheCreationTokens: 0,
    cacheReadTokens: Number.isFinite(cachedInputTokens) ? cachedInputTokens : 0,
  };
}

export class CodexAdapter implements Adapter<CodexScanState> {
  readonly source = "codex" as const;

  constructor(private readonly paths: AppPaths = getAppPaths()) {}

  async discover(): Promise<SourceStatus> {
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

  async scan(previousState: CodexScanState = {}): Promise<AdapterScanResult<CodexScanState>> {
    const sessionsDirExists = await pathExists(this.paths.codexSessionsDir);
    if (!sessionsDirExists) {
      return {
        source: this.source,
        events: [],
        nextState: previousState,
        status: await this.discover(),
      };
    }

    const files = await walkFiles(
      this.paths.codexSessionsDir,
      (filePath) => filePath.endsWith(".jsonl"),
    );
    const offsets = { ...(previousState.offsets ?? {}) };
    const fileMeta = { ...(previousState.fileMeta ?? {}) };
    const events: UsageEvent[] = [];

    for (const filePath of files) {
      const raw = await fs.readFile(filePath, "utf8");
      const lines = raw.split("\n");
      let meta = fileMeta[filePath] ?? null;

      if (!meta && lines.length > 0) {
        meta = parseSessionMeta(lines[0] ?? "", filePath);
        if (meta) {
          fileMeta[filePath] = meta;
        }
      }

      const startIndex = Math.min(offsets[filePath] ?? 0, lines.length);
      for (let index = startIndex; index < lines.length; index += 1) {
        const line = lines[index] ?? "";

        if (!meta) {
          const discoveredMeta = parseSessionMeta(line, filePath);
          if (discoveredMeta) {
            meta = discoveredMeta;
            fileMeta[filePath] = discoveredMeta;
            continue;
          }
        }

        const event = parseTokenEvent(line, meta, filePath);
        if (event) {
          events.push(event);
        }
      }

      offsets[filePath] = lines.length;
    }

    return {
      source: this.source,
      events,
      nextState: { offsets, fileMeta },
      status: {
        source: this.source,
        status: "supported" as const,
        detail: `Scanned ${files.length} Codex session files.`,
      },
    };
  }
}

export const codexInternals = {
  parseSessionMeta,
  parseTokenEvent,
};
