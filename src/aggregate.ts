import { getRecentDayKeys, toDayKey } from "./time.js";
import type { SessionSummary, UsageEvent, UsageSummary, UsageTotals } from "./types.js";

export function createEmptyTotals(): UsageTotals {
  return {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    cacheCreationTokens: 0,
    cacheReadTokens: 0,
  };
}

export function mergeTotals(target: UsageTotals, event: Partial<UsageTotals>): void {
  target.inputTokens += event.inputTokens ?? 0;
  target.outputTokens += event.outputTokens ?? 0;
  target.totalTokens += event.totalTokens ?? 0;
  target.cacheCreationTokens += event.cacheCreationTokens ?? 0;
  target.cacheReadTokens += event.cacheReadTokens ?? 0;
}

export function aggregateUsage(events: UsageEvent[], now: number = Date.now()): UsageSummary {
  const todayKey = toDayKey(now);
  const recentDays = getRecentDayKeys(7, now);
  const bySession = new Map<string, SessionSummary>();
  const byDay = new Map<string, UsageTotals>(recentDays.map((key) => [key, createEmptyTotals()]));
  const todayTotals = createEmptyTotals();

  for (const event of events) {
    const dayKey = toDayKey(event.timestamp ?? now);
    const sessionKey = `${event.source}::${event.sessionId}`;
    const existingSession =
      bySession.get(sessionKey) ??
      {
        source: event.source,
        sessionId: event.sessionId,
        projectPath: event.projectPath,
        lastActivityAt: event.timestamp,
        ...createEmptyTotals(),
      };

    mergeTotals(existingSession, event);

    if (
      !existingSession.lastActivityAt ||
      new Date(event.timestamp ?? 0).getTime() > new Date(existingSession.lastActivityAt).getTime()
    ) {
      existingSession.lastActivityAt = event.timestamp;
    }

    bySession.set(sessionKey, existingSession);

    if (!byDay.has(dayKey)) {
      byDay.set(dayKey, createEmptyTotals());
    }

    mergeTotals(byDay.get(dayKey) as UsageTotals, event);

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
    dailyTotals: recentDays.map((day) => ({
      day,
      ...(byDay.get(day) ?? createEmptyTotals()),
    })),
  };
}
