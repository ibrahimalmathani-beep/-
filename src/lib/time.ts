const OFFSET_MS = 3 * 60 * 60 * 1000; // Asia/Riyadh is UTC+3 with no DST

export function riyadhDayKey(d: Date): string {
  return new Date(d.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

export function riyadhMonthKey(d: Date): string {
  return riyadhDayKey(d).slice(0, 7);
}

export function riyadhToday(now: Date = new Date()): string {
  return riyadhDayKey(now);
}

/** UTC instants bounding a Riyadh calendar month; end is exclusive. */
export function riyadhMonthRange(month: string): { start: Date; end: Date } {
  const [y, m] = month.split("-").map(Number);
  return {
    start: new Date(Date.UTC(y, m - 1, 1) - OFFSET_MS),
    end: new Date(Date.UTC(y, m, 1) - OFFSET_MS),
  };
}

export function previousMonthKey(now: Date = new Date()): string {
  const [y, m] = riyadhMonthKey(now).split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 2, 1));
  return d.toISOString().slice(0, 7);
}

/** True when dayKey is today (Riyadh) or one of the n previous days. */
export function isWithinLastDays(dayKey: string, n: number, now: Date = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) return false;
  const day = Date.parse(`${dayKey}T00:00:00Z`);
  const today = Date.parse(`${riyadhDayKey(now)}T00:00:00Z`);
  if (Number.isNaN(day)) return false;
  const diff = (today - day) / 86_400_000;
  return diff >= 0 && diff <= n;
}
