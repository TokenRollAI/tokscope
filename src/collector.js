import { createAdapters } from "./adapters/index.js";
import { loadState, saveState } from "./state-store.js";
import { getRecentDayKeys, toDayKey } from "./time.js";

function createEmptyTotals() {
  return {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  };
}

function mergeTotals(target, event) {
  target.inputTokens += event.inputTokens ?? 0;
  target.outputTokens += event.outputTokens ?? 0;
  target.totalTokens += event.totalTokens ?? 0;
  target.cacheCreationTokens += event.cacheCreationTokens ?? 0;
  target.cacheReadTokens += event.cacheReadTokens ?? 0;
}

function applyEventsToAggregate(aggregate, events) {
  for (const event of events) {
    const sessionKey = `${event.source}::${event.sessionId}`;
    const session =
      aggregate.sessions[sessionKey] ??
      {
        source: event.source,
        sessionId: event.sessionId,
        projectPath: event.projectPath ?? "-",
        lastActivityAt: event.timestamp ?? null,
        ...createEmptyTotals(),
      };

    mergeTotals(session, event);
    if (!session.lastActivityAt || new Date(event.timestamp) > new Date(session.lastActivityAt)) {
      session.lastActivityAt = event.timestamp ?? session.lastActivityAt;
    }
    aggregate.sessions[sessionKey] = session;

    const dayKey = toDayKey(event.timestamp ?? Date.now());
    const dayTotals = aggregate.dailyTotals[dayKey] ?? createEmptyTotals();
    mergeTotals(dayTotals, event);
    aggregate.dailyTotals[dayKey] = dayTotals;
  }
}

function summarizeAggregate(aggregate, now = Date.now()) {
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

export async function collectUsage() {
  const adapters = createAdapters();
  const state = await loadState();
  const statuses = [];
  const nextState = {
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

export async function getSourceStatuses() {
  const adapters = createAdapters();
  return Promise.all(adapters.map((adapter) => adapter.discover()));
}
