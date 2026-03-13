import { AntigravityAdapter } from "./antigravity.js";
import { ClaudeAdapter } from "./claude.js";
import { CodexAdapter } from "./codex.js";
import { CursorAdapter } from "./cursor.js";
import type { Adapter } from "../types.js";

export function createAdapters(): Adapter<any>[] {
  return [
    new ClaudeAdapter(),
    new CodexAdapter(),
    new CursorAdapter(),
    new AntigravityAdapter(),
  ];
}
