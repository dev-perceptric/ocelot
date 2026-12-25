import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRounds, TIDY_EVERY, type Room, type Steps } from "../src/lib/ats/rounds.ts";

// Steps that write down when they start and end, and take as many turns as they're told.
function fake(change: Partial<Steps> = {}) {
  const log: string[] = [], reports: string[] = [];
  let clock = 1_000_000_000;
  const step = (name: string, turns = 1, n = 1) => async () => {
    log.push(`${name} starts`);
    for (let i = 0; i < turns; i++) await new Promise((r) => setImmediate(r));
    log.push(`${name} ends`);
    return n;
  };
  const begin = makeRounds({
    names: step("names"), room: async () => ({ left: 7 }), sync: step("sync", 20, 5), find: step("find", 10, 2), terms: step("terms", 2, 3), logos: step("logos", 2, 4),
    tidy: async () => { await step("tidy")(); }, report: async (d) => { reports.push(d); }, ...change,
  }, { now: () => clock, log: () => {} });
  return { begin, log, reports, wait: (ms: number) => { clock += ms; } };
}

test("one round at a time, and the next can start as soon as it ends", async () => {
  const f = fake();
  const first = f.begin()!;
  assert.equal(f.begin(), null, "taken before it even runs");
  const running = first();
  assert.equal(f.begin(), null);
  await running;
  assert.ok(f.begin());
});

test("logos and terms run beside the boards; names go first and tidying last, alone", async () => {
  const f = fake();
  await f.begin()!();
  const at = (line: string) => f.log.indexOf(line);
  assert.ok(at("names ends") < at("sync starts"), "no board moves while its jobs are written");
  assert.ok(at("logos ends") < at("sync ends") && at("terms ends") < at("logos starts"));
  assert.ok(at("tidy starts") > Math.max(...["sync", "find", "terms", "logos"].map((n) => at(`${n} ends`))));
  assert.deepEqual(f.reports, ["boards (0 min): 5 synced, 2 found, 4 logos, 3 words, 1 named"]);
});

test("short rounds don't tidy every minute", async () => {
  const f = fake();
  const tidied = () => f.log.filter((l) => l === "tidy starts").length;
  await f.begin()!();
  f.wait(60_000);
  await f.begin()!();
  assert.equal(tidied(), 1);
  assert.equal(f.log.filter((l) => l === "names starts").length, 1);
  assert.equal(f.log.filter((l) => l === "sync starts").length, 2, "the boards go on");
  f.wait(TIDY_EVERY);
  await f.begin()!();
  assert.equal(tidied(), 2);
});

test("a step that fails stops nothing else, and the next round still starts", async () => {
  const bad = async () => { throw new Error("down"); };
  const f = fake({ names: bad, terms: bad, find: bad, tidy: bad, report: bad });
  await f.begin()!();
  assert.ok(f.log.includes("sync ends") && f.log.includes("logos ends"));
  assert.ok(f.begin());
});

test("the boards share one count of the space left, and get none when it can't be read", async () => {
  const rooms: Room[] = [];
  const see = async (room: Room) => { rooms.push(room); return 0; };
  await fake({ sync: see, find: see }).begin()!();
  assert.equal(rooms[0], rooms[1]);
  assert.equal(rooms[0].left, 7);
  await fake({ sync: see, find: see, room: async () => { throw new Error("down"); } }).begin()!();
  assert.equal(rooms[2].left, 0);
});
