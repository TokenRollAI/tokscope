export type SourceName = "claude" | "codex" | "cursor" | "antigravity";

export type SourceState = "supported" | "detected_unsupported" | "missing";

export interface UsageTotals {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cacheCreationTokens: number;
  cacheReadTokens: number;
}

export interface UsageEvent extends UsageTotals {
  source: SourceName;
  sessionId: string;
  projectPath: string;
  timestamp: string | null;
}

export interface SourceStatus {
  source: SourceName;
  status: SourceState;
  detail: string;
}

export interface SessionSummary extends UsageTotals {
  source: SourceName;
  sessionId: string;
  projectPath: string;
  lastActivityAt: string | null;
}

export interface DaySummary extends UsageTotals {
  day: string;
}

export interface UsageSummary {
  todayKey: string;
  todayTotals: UsageTotals;
  sessions: SessionSummary[];
  dailyTotals: DaySummary[];
}

export interface AggregateState {
  initialized: boolean;
  sessions: Record<string, SessionSummary>;
  dailyTotals: Record<string, UsageTotals>;
}

export interface AppState {
  version: 1;
  sources: Record<string, unknown>;
  aggregate: AggregateState;
}

export interface AppPaths {
  home: string;
  dataDir: string;
  stateFile: string;
  claudeProjectsDir: string;
  codexDir: string;
  codexSessionsDir: string;
  codexLogFile: string;
  cursorDir: string;
  cursorGlobalStorageDir: string;
  antigravityDir: string;
  antigravityGeminiDir: string;
  antigravityAppSupportDir: string;
  antigravityCrashpadDir: string;
  antigravityLogsDir: string;
}

export interface AdapterScanResult<State = unknown> {
  source: SourceName;
  events: UsageEvent[];
  nextState: State;
  status: SourceStatus;
}

export interface Adapter<State = unknown> {
  source: SourceName;
  discover(): Promise<SourceStatus>;
  scan(previousState: State): Promise<AdapterScanResult<State>>;
}
