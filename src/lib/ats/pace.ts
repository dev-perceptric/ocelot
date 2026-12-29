// How fast Ocelot asks each job board system for pages. One queue per system (per data center for Workday and Oracle), shared by
// every board read on this machine. It finds its own speed: "slow down" (429) doubles the gap between requests and
// adds a pause, and each answer after that closes the gap a little. Plain functions with no app imports, so tests can
// load them.

// Milliseconds between two requests when all is well. Workable slows visitors down soonest, so it gets the longest gap.
const GAP: Record<string, number> = {
  workable: 3000, lever: 500, breezy: 250, jobvite: 250, jazzhr: 250, personio: 250, pinpoint: 250, ashby: 200, workday: 250,
  bamboohr: 200, rippling: 200, icims: 200, oracle: 250, teamtailor: 200, recruitee: 200, smartrecruiters: 125, greenhouse: 100,
  // Four in five Workday boards are in these three data centers, and at 250 they soon said "slow down" to everything.
  "workday:wd1": 1000, "workday:wd3": 1000, "workday:wd5": 1000,
};
const SLOWEST = 5000;             // the longest gap
const FIRST_PAUSE = 3000, MAX_PAUSE = 15 * 60_000;
// Workday doesn't say how long to wait, and a try every 15 minutes kept getting the same answer.
const LONGER_PAUSE: Record<string, number> = { workday: 2 * 3_600_000 };
const WAIT_FOR = 30_000;          // a pause up to this long is waited out; a longer one gives up until later

// The system asked for fewer requests. Nothing is wrong with the board: try it again later.
export class RateLimited extends Error {
  constructor(system: string) { super(`${system} asked us to slow down. Trying again later.`); }
}

// Workday's data centers (wd1, wd5...) count requests apart, and each Oracle region (us2, ocs...) is its own set of
// servers; every other system counts them together. lanes.ts names the same queues from a board.
export const paceKey = (provider: string, url: string) =>
  provider === "workday" ? `workday:${new URL(url).host.match(/\.(wd\d+)\./)?.[1] ?? ""}`
    : provider === "oracle" ? `oracle:${new URL(url).host.match(/\.fa\.([a-z0-9-]+)\.oraclecloud\./)?.[1] ?? ""}` : provider;

type Lane = { gap: number; next: number; until: number; strikes: number; slowedAt: number };
export function makePacer({ now = Date.now, sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)), gaps = GAP }: { now?: () => number; sleep?: (ms: number) => Promise<void>; gaps?: Record<string, number> } = {}) {
  const lanes = new Map<string, Lane>();
  const usual = (key: string) => gaps[key] ?? gaps[key.split(":")[0]] ?? 250;
  const lane = (key: string) => {
    let l = lanes.get(key);
    if (!l) lanes.set(key, (l = { gap: usual(key), next: 0, until: 0, strikes: 0, slowedAt: -1 }));
    return l;
  };
  return {
    // Waits for this system's turn and says when the request starts. Throws RateLimited while it's in a long pause.
    async turn(key: string): Promise<number> {
      const l = lane(key);
      for (;;) {
        const pause = l.until - now();
        if (pause > WAIT_FOR) throw new RateLimited(key.split(":")[0]);
        if (pause > 0) { await sleep(pause); continue; }
        const at = Math.max(now(), l.next);
        l.next = at + l.gap;
        if (at > now()) await sleep(at - now());
        if (l.until <= now()) return now();
      }
    },
    // The system answered 429 to a request that started at `started`. It pauses for as long as it says, or longer each
    // time in a row when it doesn't say. Requests already on their way when it first said so count as one.
    slowDown(key: string, retryAfter: string | null, started: number) {
      const l = lane(key);
      const said = Number(retryAfter) * 1000;
      if (retryAfter && said > 0) l.until = Math.max(l.until, now() + Math.min(said, MAX_PAUSE));
      if (started <= l.slowedAt) return;
      l.slowedAt = now();
      l.gap = Math.min(SLOWEST, l.gap * 2);
      l.strikes++;
      if (!(retryAfter && said > 0)) l.until = Math.max(l.until, now() + Math.min(FIRST_PAUSE * 2 ** (l.strikes - 1), LONGER_PAUSE[key.split(":")[0]] ?? MAX_PAUSE));
    },
    fine(key: string) {
      const l = lane(key);
      l.strikes = 0;
      l.gap = Math.max(usual(key), l.gap * 0.95);
    },
    paused: (key: string) => (lanes.get(key)?.until ?? 0) - now() > WAIT_FOR,
  };
}
export const pacer = makePacer();
