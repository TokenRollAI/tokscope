import os from "node:os";
import path from "node:path";
import type { AppPaths } from "./types.js";

export function expandHome(inputPath: string): string {
  if (!inputPath.startsWith("~")) {
    return inputPath;
  }

  return path.join(os.homedir(), inputPath.slice(1));
}

export function getAppPaths(): AppPaths {
  const home = os.homedir();
  const dataDir = path.join(home, ".tokscope");

  return {
    home,
    dataDir,
    stateFile: path.join(dataDir, "state.json"),
    claudeProjectsDir: path.join(home, ".claude", "projects"),
    codexDir: path.join(home, ".codex"),
    codexSessionsDir: path.join(home, ".codex", "sessions"),
    codexLogFile: path.join(home, ".codex", "log", "codex-tui.log"),
    cursorDir: path.join(home, "Library", "Application Support", "Cursor"),
    cursorGlobalStorageDir: path.join(
      home,
      "Library",
      "Application Support",
      "Cursor",
      "User",
      "globalStorage",
    ),
    antigravityDir: path.join(home, ".antigravity"),
    antigravityGeminiDir: path.join(home, ".gemini", "antigravity"),
    antigravityAppSupportDir: path.join(home, "Library", "Application Support", "Antigravity"),
    antigravityCrashpadDir: path.join(
      home,
      "Library",
      "Application Support",
      "Antigravity",
      "Crashpad",
      "pending",
    ),
    antigravityLogsDir: path.join(
      home,
      "Library",
      "Application Support",
      "Antigravity",
      "logs",
    ),
  };
}
