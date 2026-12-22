import assert from "node:assert/strict";
import { test } from "node:test";
import { gb, serverSpace, spaceStats } from "../src/lib/serverSpace.ts";

test("sizes read in GB", () => {
  assert.equal(gb(3_240_000_000), "3.2 GB");
  assert.equal(gb(412_600_000_000), "413 GB");
  assert.equal(gb(0), "0 GB");
});

test("the server's space is read and labelled", async () => {
  const s = await serverSpace();
  assert.ok(s);
  assert.ok(s.diskTotal > 0 && s.diskFree >= 0 && s.diskFree <= s.diskTotal);
  assert.ok(s.memoryTotal > 0 && s.memoryFree <= s.memoryTotal);
  assert.ok(s.threads > 0);
  assert.deepEqual(spaceStats({ diskFree: 300e9, diskTotal: 500e9, memoryFree: 12.5e9, memoryTotal: 33e9, load: 1.26, threads: 12 }), [
    ["Free disk", "300 GB", "of 500 GB"],
    ["Free memory", "12.5 GB", "of 33 GB"],
    ["Load, 15 minutes", "1.3", "of 12 threads"],
  ]);
});
