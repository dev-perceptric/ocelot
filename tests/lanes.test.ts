import { test } from "node:test";
import assert from "node:assert/strict";
import { laneOf, runLanes } from "../src/lib/ats/lanes.ts";
import { paceKey } from "../src/lib/ats/pace.ts";

type B = { id: string; provider: string | null; board: string | null };
const boards = (provider: string, n: number, tail = "") => Array.from({ length: n }, (_, i): B => ({ id: `${provider}${tail}${i}`, provider, board: `acme${i}${tail}` }));
// A stand-in for the database: hands out boards not finished yet, leaving out the lanes it's told to.
const line = (all: B[], asked: string[][] = [], most = 1000) => async (skip: string[]) => { asked.push(skip); return all.filter((b) => !skip.includes(laneOf(b))).slice(0, most); };
const tick = (ms = 1) => new Promise<void>((r) => setTimeout(r, ms));

test("a board's lane is the queue its requests wait in", () => {
  assert.equal(laneOf({ provider: "workday", board: "acme.wd5.Careers" }), paceKey("workday", "https://acme.wd5.myworkdayjobs.com/x"));
  assert.equal(laneOf({ provider: "oracle", board: "eeho.fa.us2.CX_1" }), paceKey("oracle", "https://eeho.fa.us2.oraclecloud.com/x"));
  assert.equal(laneOf({ provider: "oracle", board: "fa-abcd-saasfaprod1.fa.ocs.jobsearch" }), "oracle:ocs");
  assert.equal(laneOf({ provider: "greenhouse", board: "acme" }), "greenhouse");
  assert.equal(laneOf({ provider: null, board: null }), "names");
});

test("every board gets its turn once, and no lane or system takes too many places", async () => {
  const all = [...boards("workday", 9, ".wd1.X"), ...boards("workday", 9, ".wd3.X"), ...boards("greenhouse", 9), ...boards("lever", 2)];
  const busy = new Map<string, number>(), most = new Map<string, number>(), did: string[] = [];
  const add = (k: string, n: number) => { busy.set(k, (busy.get(k) ?? 0) + n); most.set(k, Math.max(most.get(k) ?? 0, busy.get(k)!)); };
  await runLanes({
    refill: line(all), idOf: (b) => b.id, paused: () => false, stopAt: Date.now() + 5000, workers: 20, perSystem: 3, wait: 1,
    work: async (b) => { const keys = [laneOf(b), `${b.provider} all`]; keys.forEach((k) => add(k, 1)); did.push(b.id); await tick(3); keys.forEach((k) => add(k, -1)); },
  });
  assert.equal(did.length, all.length);
  assert.equal(new Set(did).size, all.length);
  assert.equal(most.get("greenhouse"), 3, "at most four of a lane, and three of a system here");
  assert.equal(most.get("workday:wd1"), 2, "two of one Workday data center");
  assert.equal(most.get("workday all"), 3);
});

test("a slow lane doesn't hold the others up: they're refilled while it works", async () => {
  const slow = boards("workday", 3, ".wd1.X"), quick = boards("greenhouse", 40);
  const done = new Set<string>();
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await runLanes({
    // Two of each lane at a time.
    refill: async (skip) => [slow, quick].flatMap((l) => l.filter((b) => !done.has(b.id) && !skip.includes(laneOf(b))).slice(0, 2)),
    idOf: (b) => b.id, paused: () => false, stopAt: Date.now() + 5000, workers: 6, refillEvery: 1, wait: 1,
    work: async (b) => { if (b.provider === "workday") await held; else await tick(); done.add(b.id); if (done.size === 40) release(); },
  });
  assert.equal(done.size, 43);
});

test("a lane that was asked to slow down is left alone, and the run ends", async () => {
  const asked: string[][] = [], did: string[] = [];
  let slow = false;
  await runLanes({
    refill: line([...boards("workable", 20), ...boards("lever", 3)], asked), idOf: (b) => b.id, paused: (l) => slow && l === "workable", stopAt: Date.now() + 5000, workers: 2, wait: 1,
    work: async (b) => { did.push(b.id); if (b.provider === "workable") slow = true; await tick(); },
  });
  assert.equal(did.filter((d) => d.startsWith("lever")).length, 3);
  assert.ok(did.length < 8);
  assert.ok(asked.at(-1)!.includes("workable"));
});

test("the run stops when its time is up", async () => {
  let n = 0;
  await runLanes({ refill: line(boards("greenhouse", 1000)), idOf: (b) => b.id, paused: () => false, stopAt: Date.now() + 40, workers: 4, wait: 1, work: async () => { n++; await tick(10); } });
  assert.ok(n > 0 && n < 100);
});
