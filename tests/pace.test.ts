import { test } from "node:test";
import assert from "node:assert/strict";
import { Blocked, Down, isSecurityCheck, makePacer, paceKey, RateLimited } from "../src/lib/ats/pace.ts";

const clock = () => { let t = 1_000_000; return { now: () => t, sleep: async (ms: number) => { t += ms; }, skip: (ms: number) => { t += ms; } }; };

test("requests to one system are spaced out, and systems don't wait for each other", async () => {
  const c = clock(), p = makePacer({ ...c, gaps: { a: 100, b: 100 } });
  const t0 = c.now();
  for (let i = 0; i < 5; i++) await p.turn("a");
  assert.equal(c.now() - t0, 400);
  await p.turn("b");
  assert.equal(c.now() - t0, 400);
});

test("a 429 slows the system down, and good answers bring the speed back", async () => {
  const c = clock(), p = makePacer({ ...c, gaps: { a: 100 } });
  p.slowDown("a", null, await p.turn("a"));
  const said = c.now();
  await p.turn("a");
  assert.equal(c.now() - said, 3000, "a short pause first");
  const t1 = c.now();
  await p.turn("a");
  assert.equal(c.now() - t1, 200, "then twice the gap");
  for (let i = 0; i < 50; i++) p.fine("a");
  await p.turn("a");
  const t2 = c.now();
  await p.turn("a");
  assert.equal(c.now() - t2, 100, "back to the usual gap");
});

test("requests already on their way count as one 429", async () => {
  const c = clock(), p = makePacer({ ...c, gaps: { a: 100 } });
  const started = [await p.turn("a"), await p.turn("a"), await p.turn("a"), await p.turn("a")];
  for (const s of started) p.slowDown("a", null, s);
  assert.equal(p.paused("a"), false);
  const said = c.now();
  await p.turn("a");
  assert.equal(c.now() - said, 3000);
});

test("a system that keeps saying slow down is left alone for longer each time", async () => {
  const c = clock(), p = makePacer({ ...c, gaps: { a: 100 } });
  for (let i = 0; i < 5; i++) { c.skip(1); p.slowDown("a", null, await p.turn("a")); }
  assert.ok(p.paused("a"));
  await assert.rejects(p.turn("a"), RateLimited);
  c.skip(48_001);
  await p.turn("a");
});

test("Retry-After is followed, up to 15 minutes", async () => {
  const c = clock(), p = makePacer({ ...c, gaps: { a: 100 } });
  p.slowDown("a", "120", await p.turn("a"));
  await assert.rejects(p.turn("a"), RateLimited);
  c.skip(119_000);
  const t = c.now();
  await p.turn("a");
  assert.equal(c.now() - t, 1000);
  p.slowDown("a", "86400", await p.turn("a"));
  c.skip(15 * 60_000);
  await p.turn("a");
});

test("Workday's data centers are paced apart", () => {
  assert.equal(paceKey("workday", "https://acme.wd5.myworkdayjobs.com/x"), "workday:wd5");
  assert.equal(paceKey("bamboohr", "https://acme.bamboohr.com/careers"), "bamboohr");
});

// Milliseconds between two requests when all is well.
const gapOf = async (key: string) => {
  const c = clock(), p = makePacer(c);
  await p.turn(key);
  const t = c.now();
  await p.turn(key);
  return c.now() - t;
};
test("Workday's three biggest data centers are asked more slowly than the others", async () => {
  for (const wd of ["wd1", "wd3", "wd5"]) assert.equal(await gapOf(`workday:${wd}`), 1000);
  assert.equal(await gapOf("workday:wd12"), 250);
});

// How long a system is left alone once it has said "slow down" many times in a row, without saying for how long.
const longestPause = async (key: string) => {
  const c = clock(), p = makePacer(c);
  for (let i = 0; i < 20; i++) { p.slowDown(key, null, c.now()); c.skip(3 * 3_600_000); }
  p.slowDown(key, null, c.now());
  let minutes = 0;
  while (p.paused(key)) { c.skip(60_000); minutes++; }
  return minutes;
};
test("Workday is left alone for up to 2 hours when it keeps saying slow down, others for 15 minutes", async () => {
  assert.equal(await longestPause("workday:wd1"), 120);
  assert.equal(await longestPause("bamboohr"), 15);
});

test("a security check is told apart from a real slow down", () => {
  assert.equal(isSecurityCheck(new Headers({ "CF-Mitigated": "challenge" })), true);
  assert.equal(isSecurityCheck(new Headers({ "Retry-After": "60" })), false);
});

test("a system is blocked after security checks at three companies in a row, for a week", async () => {
  const c = clock(), p = makePacer({ ...c, gaps: { a: 100, b: 100 } });
  assert.equal(p.securityCheck("a", "one"), false);
  assert.equal(p.securityCheck("a", "one"), false, "the same company counts once");
  assert.equal(p.securityCheck("a", "two"), false);
  p.fine("a");
  assert.equal(p.securityCheck("a", "three"), false, "a good answer starts the count over");
  assert.equal(p.securityCheck("a", "four"), false);
  assert.equal(p.paused("a"), false);
  assert.equal(p.securityCheck("a", "five"), true);
  assert.ok(p.paused("a"));
  await assert.rejects(p.turn("a"), Blocked);
  await assert.rejects(p.turn("a"), RateLimited, "so a board keeps its place, as with slow down");
  await p.turn("b");
  c.skip(7 * 86_400_000);
  assert.equal(p.paused("a"), false);
  await p.turn("a");
  assert.equal(p.securityCheck("a", "one"), false, "it counts from the start again");
});

test("a system is down after five boards in a row can't be reached, for 6 hours", async () => {
  const c = clock(), p = makePacer({ ...c, gaps: { a: 100, b: 100 } });
  for (const b of ["1", "1", "2", "3", "4"]) assert.equal(p.unreachable("a", b), false);
  p.reached("a");
  for (const b of ["5", "6", "7", "8"]) assert.equal(p.unreachable("a", b), false, "a board that was read starts the count over");
  assert.equal(p.unreachable("a", "9"), true);
  assert.ok(p.paused("a"));
  await assert.rejects(p.turn("a"), Down);
  await assert.rejects(p.turn("a"), RateLimited);
  await p.turn("b");
  c.skip(6 * 3_600_000);
  assert.equal(p.paused("a"), false);
  await p.turn("a");
  assert.equal(p.unreachable("a", "1"), false);
});
