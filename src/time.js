export function toDayKey(timestamp) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatTimestamp(timestamp) {
  if (!timestamp) {
    return "-";
  }

  return new Date(timestamp).toLocaleString();
}

export function getRecentDayKeys(count, now = Date.now()) {
  const keys = [];
  const date = new Date(now);
  date.setHours(12, 0, 0, 0);

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const current = new Date(date);
    current.setDate(date.getDate() - offset);
    keys.push(toDayKey(current.toISOString()));
  }

  return keys;
}
