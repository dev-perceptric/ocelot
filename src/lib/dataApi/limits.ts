// How fast the jobs API may be called. Kept in memory, because it runs as one container (docs/m16-jobs-api.md); the
// daily limit is in the database (api_call), so a restart doesn't reset it.

// So many calls a second for each name, saved up to one second's worth.
export class Rate {
  private seen = new Map<string, { left: number; at: number }>();
  private now: () => number;
  constructor(now: () => number = Date.now) { this.now = now; }

  take(name: string, perSecond: number): { ok: boolean; left: number } {
    const now = this.now();
    // Anyone away for a second starts full again, so old names can go.
    if (this.seen.size > 10_000) for (const [k, v] of this.seen) if (now - v.at > 1000) this.seen.delete(k);
    const had = this.seen.get(name);
    const left = had ? Math.min(perSecond, had.left + ((now - had.at) / 1000) * perSecond) : perSecond;
    const ok = left >= 1;
    this.seen.set(name, { left: ok ? left - 1 : left, at: now });
    return { ok, left: Math.floor(ok ? left - 1 : left) };
  }
}

// Heavy work: `each` at a time per account, `all` at a time together, and `waiting` more in line. The website shares the
// database, so a rush of searches here waits instead of slowing it down.
export class Gate {
  private max: { each: number; all: number; waiting: number };
  private mine = new Map<string, number>();
  private running = 0;
  private line: (() => void)[] = [];
  constructor(max: { each: number; all: number; waiting: number }) { this.max = max; }

  async run<T>(name: string, work: () => Promise<T>): Promise<T> {
    const n = this.mine.get(name) ?? 0;
    if (n >= this.max.each) throw new Error("too_many");
    if (this.running >= this.max.all && this.line.length >= this.max.waiting) throw new Error("busy");
    this.mine.set(name, n + 1);
    try {
      // Whoever finishes hands their place straight to the next in line.
      if (this.running >= this.max.all) await new Promise<void>((go) => this.line.push(go));
      else this.running++;
      try { return await work(); } finally {
        const next = this.line.shift();
        if (next) next(); else this.running--;
      }
    } finally {
      const left = this.mine.get(name)! - 1;
      if (left) this.mine.set(name, left); else this.mine.delete(name);
    }
  }
}
