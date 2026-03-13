import { createEmptyTotals, mergeTotals } from "./aggregate.js";
import { createAdapters } from "./adapters/index.js";
import { loadState, saveState } from "./state-store.js";
import { getRecentDayKeys, toDayKey } from "./time.js";
import type { AppState, SourceStatus, UsageEvent, UsageSummary, UsageTotals } from "./types.js";

function applyEventsToAggregate(aggregate: AppState["aggregate"], events: UsageEvent[]): void {
  for (const event of events) {
    const sessionKey = `${event.source}::${event.sessionId}`;
    const session =
      aggregate.sessions[sessionKey] ??
      {
        source: event.source,
        sessionId: event.sessionId,
        projectPath: event.projectPath ?? "-",
        lastActivityAt: event.timestamp,
        ...createEmptyTotals(),
      };

    mergeTotals(session, event);
    if (
      !session.lastActivityAt ||
      new Date(event.timestamp ?? 0).getTime() > new Date(session.lastActivityAt).getTime()
    ) {
      session.lastActivityAt = event.timestamp;
    }
    aggregate.sessions[sessionKey] = session;

    const dayKey = toDayKey(event.timestamp ?? Date.now());
    const dayTotals = aggregate.dailyTotals[dayKey] ?? createEmptyTotals();
    mergeTotals(dayTotals, event);
    aggregate.dailyTotals[dayKey] = dayTotals;
  }
}

function summarizeAggregate(aggregate: AppState["aggregate"], now: number = Date.now()): UsageSummary {
  const todayKey = toDayKey(now);
  const recentKeys = getRecentDayKeys(7, now);
  const todayTotals = aggregate.dailyTotals[todayKey] ?? createEmptyTotals();

  return {
    todayKey,
    todayTotals,
    sessions: Object.values(aggregate.sessions).sort((left, right) => {
      const leftTime = left.lastActivityAt ? new Date(left.lastActivityAt).getTime() : 0;
      const rightTime = right.lastActivityAt ? new Date(right.lastActivityAt).getTime() : 0;
      return rightTime - leftTime;
    }),
    dailyTotals: recentKeys.map((day) => ({
      day,
      ...(aggregate.dailyTotals[day] ?? createEmptyTotals()),
    })),
  };
}

export async function collectUsage(): Promise<{ summary: UsageSummary; statuses: SourceStatus[] }> {
  const adapters = createAdapters();
  const state = await loadState();
  const statuses: SourceStatus[] = [];
  const nextState: AppState = {
    version: 1,
    sources: { ...state.sources },
    aggregate: {
      initialized: state.aggregate.initialized,
      sessions: { ...state.aggregate.sessions },
      dailyTotals: { ...state.aggregate.dailyTotals },
    },
  };
  const forceFullRescan = !state.aggregate.initialized;

  for (const adapter of adapters) {
    const currentSourceState = forceFullRescan ? {} : state.sources[adapter.source] ?? {};
    const result = await adapter.scan(currentSourceState);
    statuses.push(result.status);
    nextState.sources[adapter.source] = result.nextState ?? currentSourceState;
    applyEventsToAggregate(nextState.aggregate, result.events);
  }

  nextState.aggregate.initialized = true;
  await saveState(nextState);

  return { summary: summarizeAggregate(nextState.aggregate), statuses };
}

export async function getSourceStatuses(): Promise<SourceStatus[]> {
  const adapters = createAdapters();
  return Promise.all(adapters.map((adapter) => adapter.discover()));
}
