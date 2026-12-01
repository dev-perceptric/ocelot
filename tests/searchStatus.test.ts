import { test } from "node:test";
import assert from "node:assert/strict";
import { alertNote, isSearchStatus, readStatus, SEARCH_STATUSES, statusLabel } from "../src/lib/searchStatus.ts";

test("four statuses, each with a label and a line", () => {
  assert.deepEqual(SEARCH_STATUSES.map((s) => s.value), ["active", "open", "paused", "hired"]);
  assert.equal(statusLabel("hired"), "Got a job");
  assert.ok(SEARCH_STATUSES.every((s) => s.line.endsWith(".")));
});
test("unknown values read as actively looking", () => {
  assert.ok(isSearchStatus("paused"));
  assert.ok(!isSearchStatus("retired"));
  assert.equal(readStatus(null), "active");
  assert.equal(readStatus("open"), "open");
});
test("Settings explains what happens to alerts", () => {
  assert.equal(alertNote("active"), null);
  assert.match(alertNote("open")!, /once a week/);
  assert.match(alertNote("paused")!, /no job alerts/);
});

test("the statuses match the database's list", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../supabase/migrations/050_search_status.sql", import.meta.url), "utf8");
  const list = sql.match(/search_status in \(([^)]*)\)\)/)?.[1].split(",").map((s) => s.trim().replace(/'/g, ""));
  assert.deepEqual(list, SEARCH_STATUSES.map((s) => s.value));
});
