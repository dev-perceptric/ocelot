import assert from "node:assert/strict";
import { test } from "node:test";
import { remember } from "../src/lib/remember.ts";

const settle = () => new Promise((r) => setImmediate(r));

test("people who ask at the same moment share one read, and the answer is kept", async () => {
  let reads = 0, now = 0;
  const get = remember(async () => { await settle(); return ++reads; }, { keepMs: 100, retryMs: 10, now: () => now });
  assert.deepEqual(await Promise.all([get(), get(), get()]), [1, 1, 1]);
  now = 99;
  assert.equal(await get(), 1);
  assert.equal(reads, 1);
});

test("an old answer is given out while the next one is read, once", async () => {
  let reads = 0, now = 0;
  const get = remember(async () => { await settle(); return ++reads; }, { keepMs: 100, retryMs: 10, now: () => now });
  await get();
  now = 100;
  assert.deepEqual(await Promise.all([get(), get()]), [1, 1]);
  await settle(); await settle();
  assert.equal(await get(), 2);
  assert.equal(reads, 2);
});

test("after a failed read, the next try waits, and an old answer still shows", async (t) => {
  t.mock.method(console, "error", () => {});
  let reads = 0, now = 0, broken = true;
  const get = remember(async () => { reads++; if (broken) throw new Error("slow"); return reads; }, { keepMs: 100, retryMs: 10, now: () => now });
  assert.equal(await get(), null);
  now = 9;
  assert.equal(await get(), null);
  assert.equal(reads, 1);
  now = 10; broken = false;
  assert.equal(await get(), 2);
  now = 110; broken = true;
  assert.equal(await get(), 2);
  await settle();
  assert.equal(await get(), 2);
  assert.equal(reads, 3);
});
