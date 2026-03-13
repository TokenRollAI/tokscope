export function toDayKey(timestamp: string | number | Date): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatTimestamp(timestamp: string | null): string {
  if (!timestamp) {
    return "-";
  }

  return new Date(timestamp).toLocaleString();
}

export function getRecentDayKeys(count: number, now: number = Date.now()): string[] {
  const keys: string[] = [];
  const anchor = new Date(now);
  anchor.setHours(12, 0, 0, 0);

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const current = new Date(anchor);
    current.setDate(anchor.getDate() - offset);
    keys.push(toDayKey(current.toISOString()));
  }

  return keys;
}
