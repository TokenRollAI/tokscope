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

export function aggregateUsage(events, now = Date.now()) {
  const todayKey = toDayKey(now);
  const recentDays = getRecentDayKeys(7, now);
  const bySession = new Map();
  const byDay = new Map(recentDays.map((key) => [key, createEmptyTotals()]));
  const todayTotals = createEmptyTotals();

  for (const event of events) {
    const dayKey = toDayKey(event.timestamp ?? now);
    const sessionKey = `${event.source}::${event.sessionId}`;
    const existingSession =
      bySession.get(sessionKey) ??
      {
        source: event.source,
        sessionId: event.sessionId,
        projectPath: event.projectPath ?? "-",
        lastActivityAt: event.timestamp ?? null,
        ...createEmptyTotals(),
      };

    mergeTotals(existingSession, event);

    if (!existingSession.lastActivityAt || new Date(event.timestamp) > new Date(existingSession.lastActivityAt)) {
      existingSession.lastActivityAt = event.timestamp ?? existingSession.lastActivityAt;
    }

    bySession.set(sessionKey, existingSession);

    if (!byDay.has(dayKey)) {
      byDay.set(dayKey, createEmptyTotals());
    }

    mergeTotals(byDay.get(dayKey), event);

    if (dayKey === todayKey) {
      mergeTotals(todayTotals, event);
    }
  }

  return {
    todayKey,
    todayTotals,
    sessions: [...bySession.values()].sort((left, right) => {
      const leftTime = left.lastActivityAt ? new Date(left.lastActivityAt).getTime() : 0;
      const rightTime = right.lastActivityAt ? new Date(right.lastActivityAt).getTime() : 0;
      return rightTime - leftTime;
    }),
    dailyTotals: recentDays.map((key) => ({
      day: key,
      ...byDay.get(key),
    })),
  };
}
