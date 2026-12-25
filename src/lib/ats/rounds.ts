// Job board work runs in rounds, one after another. The worker asks for a round every minute (scripts/worker.mjs); while
// one is going, the answer is "running". So the next round starts within about a minute of the last one, and board work
// is back just as soon after a deploy. Plain functions with no app imports, so tests can load them.

type Step = () => Promise<number>;
export type Room = { left: number };
export type Steps = {
  names: Step;                              // moves boards to the right company
  room: () => Promise<Room>;                // space left under the cap
  sync: (room: Room) => Promise<number>;
  find: (room: Room) => Promise<number>;
  terms: Step;
  logos: Step;
  tidy: () => Promise<void>;                // each job's shown copy, then the page counts
  report: (done: string) => Promise<void>;
};
// Names and tidying are heavy on the database, and a round with little to do ends early: about once an hour is enough.
// A little under an hour, so a full round never just misses its turn.
export const TIDY_EVERY = 45 * 60_000;

export function makeRounds(steps: Steps, { now = Date.now, log = console.error }: { now?: () => number; log?: (...parts: unknown[]) => void } = {}) {
  let running = false, tidiedAt = -Infinity;
  // A step that fails never stops the others: it counts as -1.
  const safe = async (name: string, step: Step) => {
    try { return await step(); } catch (e) { log(`boards: ${name} failed`, e); return -1; }
  };
  // The round to run, or null while one is going.
  return function begin(): (() => Promise<void>) | null {
    if (running) return null;
    running = true;
    return async () => {
      const started = now();
      try {
        const full = started - tidiedAt >= TIDY_EVERY;
        if (full) tidiedAt = started;
        // Alone and first, so no board moves to another company while its jobs are being written.
        const named = full ? await safe("names", steps.names) : 0;
        // Sync and finding share the space left under the cap. If it can't be read, nothing new comes in this round.
        const room: Room = { left: 0 };
        await safe("cap", async () => { room.left = (await steps.room()).left; return 0; });
        const [synced, found, [terms, logos]] = await Promise.all([
          safe("sync", () => steps.sync(room)),
          safe("finding", () => steps.find(room)),
          // Beside the boards, one after the other, so they take no time from them.
          (async () => [await safe("terms", steps.terms), await safe("logos", steps.logos)])(),
        ]);
        // Between rounds, because it writes to the same jobs as the sync.
        if (full) await safe("tidying", async () => { await steps.tidy(); return 0; });
        const minutes = Math.round((now() - started) / 60_000);
        await safe("report", async () => { await steps.report(`boards (${minutes} min): ${synced} synced, ${found} found, ${logos} logos, ${terms} words, ${named} named`); return 0; });
      } finally {
        running = false;
      }
    };
  };
}
