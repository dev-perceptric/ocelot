// Which board to read next. Boards wait in lanes, one per queue in pace.ts (a job board system, or one data center of
// Workday or Oracle), and the lanes take turns, so a system with thousands of boards never holds up the rest. The
// database hands boards out the same way (board_lane in 075_board_lanes.sql). Plain functions with no app imports,
// so tests can load them.

type Board = { provider: string | null; board: string | null };
// A name with no known board yet is tried on many systems, so names have a lane of their own.
export function laneOf({ provider, board }: Board): string {
  if (!provider) return "names";
  if (provider === "workday") return `workday:${board?.split(".")[1]?.toLowerCase() ?? ""}`;
  if (provider === "oracle") return `oracle:${board?.match(/\.fa\.([a-z0-9-]+)\./i)?.[1].toLowerCase() ?? ""}`;
  return provider;
}
// Boards of one lane read at the same time. Workday and Oracle boards open up to four pages at once each, and two of
// those already use a data center's whole pace.
const LANE = 4, DATA_CENTER = 2;

type Run<T> = {
  refill: (skip: string[]) => Promise<T[]>;   // boards that are due, a few of each lane, without the lanes in `skip`
  work: (board: T) => Promise<void>;
  idOf: (board: T) => string;
  paused: (lane: string) => boolean;
  stopAt: number;
  workers: number;
  perSystem?: number;     // boards of one system at the same time, all its data centers together
  refillEvery?: number;   // ms between two looks for more boards while others are still being read
  wait?: number;
};
// Reads every board that's due, once, until time is up. A lane that was asked to slow down is left alone.
export async function runLanes<T extends Board>({ refill, work, idOf, paused, stopAt, workers, perSystem = 8, refillEvery = 20_000, wait = 200 }: Run<T>): Promise<void> {
  const queue: T[] = [];
  const taken = new Set<string>();
  const active = new Map<string, number>();
  const busy = (key: string) => active.get(key) ?? 0;
  const count = (b: T, n: number) => { for (const key of [`lane ${laneOf(b)}`, `system ${b.provider}`]) active.set(key, busy(key) + n); };
  const free = (b: T) => {
    const lane = laneOf(b);
    return !paused(lane) && busy(`lane ${lane}`) < (lane.includes(":") ? DATA_CENTER : LANE) && busy(`system ${b.provider}`) < perSystem;
  };
  const resting = new Set<string>();
  let filling: Promise<void> | null = null, filledAt = -Infinity;
  const fill = async () => {
    for (const b of queue) if (paused(laneOf(b))) resting.add(laneOf(b));
    // Lanes with boards still waiting here don't need more yet.
    const skip = new Set([...queue.map(laneOf), ...[...resting].filter(paused)]);
    for (const b of await refill([...skip])) if (!taken.has(idOf(b))) { taken.add(idOf(b)); queue.push(b); }
    filledAt = Date.now();
  };
  await Promise.all(Array.from({ length: workers }, async () => {
    while (Date.now() < stopAt) {
      const i = queue.findIndex(free);
      if (i >= 0) {
        const [b] = queue.splice(i, 1);
        count(b, 1);
        try { await work(b); } finally { count(b, -1); if (paused(laneOf(b))) resting.add(laneOf(b)); }
        continue;
      }
      const open = () => queue.some((b) => !paused(laneOf(b)));
      if (!open() || Date.now() - filledAt >= refillEvery) {
        await (filling ??= fill().finally(() => { filling = null; }));
        if (!open()) return;
      }
      await new Promise((r) => setTimeout(r, wait));
    }
  }));
}
