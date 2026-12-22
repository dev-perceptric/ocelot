// Use by day for the API's account page. Plain functions, so tests can load them. Days are counted in UTC.
export type Day = { day: string; credits: number; jobs: number; companies: number; calls: number };

// The last n days up to today, oldest first. Days without a call aren't saved, so they're filled in with zeros.
export function lastDays(rows: Day[], n: number, now = new Date()): Day[] {
  const by = new Map(rows.map((r) => [r.day, r]));
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Array.from({ length: n }, (_, i) => {
    const day = new Date(today - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return by.get(day) ?? { day, credits: 0, jobs: 0, companies: 0, calls: 0 };
  });
}

// The number on the chart's top line: 10, 20, 50, 100 and so on, whichever fits the busiest day.
export function topOf(most: number): number {
  if (most <= 4) return 4;
  for (let size = 10; ; size *= 10) for (const step of [1, 2, 5]) if (most <= step * size) return step * size;
}
