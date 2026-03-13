import { ClaudeAdapter } from "./claude.js";
import { CodexAdapter } from "./codex.js";
import { CursorAdapter } from "./cursor.js";
import { AntigravityAdapter } from "./antigravity.js";

export function createAdapters() {
  return [
    new ClaudeAdapter(),
    new CodexAdapter(),
    new CursorAdapter(),
    new AntigravityAdapter(),
  ];
}
