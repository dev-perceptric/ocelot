import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { agreedTo, TERMS_DAY, TERMS_VERSION } from "../src/lib/apiTerms.ts";
import { EFFECTIVE, inTime, PER_DAY, sendAt } from "../src/lib/termsNotice.ts";
import { unusedValue } from "../src/lib/dataPacks.ts";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the website and the database agree on which terms are the newest", () => {
  const all = readdirSync(new URL("../supabase/migrations/", import.meta.url)).filter((f) => f.endsWith(".sql")).sort().map((f) => read(`supabase/migrations/${f}`)).join("\n");
  const versions = [...all.matchAll(/function public\.data_terms_version\(\)[\s\S]*?select '([\d.-]+)'/g)].map((m) => m[1]);
  assert.equal(versions.at(-1), TERMS_VERSION);
  assert.match(TERMS_DAY, /^\d{1,2} \w+ 20\d\d$/);
});

for (const [path, sections] of [["src/app/(site)/terms/api/page.tsx", 18], ["src/app/(site)/terms/page.tsx", 12]] as const) test(`${path}: clauses are numbered in order, and every section named in it exists`, () => {
  const page = read(path);
  const parts = page.split(/^\s+id: "/m).slice(1), all = new Set<string>();
  parts.forEach((part, i) => {
    const found = [...part.matchAll(/<Clause n="([\d.]+)"/g)].map((m) => m[1]);
    assert.deepEqual(found, found.map((_, n) => `${i + 1}.${n + 1}`));
    for (const n of [`${i + 1}`, ...found]) all.add(n);
  });
  assert.equal(parts.length, sections);
  for (const [, first, second] of page.matchAll(/Sections? (\d+(?:\.\d+)?)(?:(?: and| through) (\d+(?:\.\d+)?))?/g)) for (const n of [first, second]) if (n) assert.ok(all.has(n), `Section ${n}`);
});

test("the terms have no open questions left in them", () => {
  assert.doesNotMatch(read("src/app/(site)/terms/api/page.tsx"), /\[[a-z][^\]{}]*\][^(]|Lawyer|[Dd]raft/);
});

test("the notice about new terms goes out in small batches, and only while there's time", () => {
  const now = new Date("2026-12-28T09:00:00Z");
  assert.equal(+sendAt(PER_DAY - 1, now), +now);
  assert.equal(+sendAt(PER_DAY, now) - +now, 86_400_000);
  assert.ok(inTime(0, now) && inTime(PER_DAY * 30, now));
  assert.ok(!inTime(PER_DAY * 40, now) && !inTime(1, new Date(EFFECTIVE)));
});

test("only a ticked box counts as agreeing", () => {
  const form = new FormData();
  assert.equal(agreedTo(form), undefined);
  form.set("terms", "");
  assert.equal(agreedTo(form), undefined);
  form.set("terms", TERMS_VERSION);
  assert.equal(agreedTo(form), TERMS_VERSION);
});

test("unused credits are worth what was paid for them", () => {
  assert.equal(unusedValue(1900, 2000, 1999), 1899); // the same as in tests/db/boundaries.sql
  assert.equal(unusedValue(34900, 200_000, 2), 0);
  assert.equal(unusedValue(5900, 10_000, 10_000), 5900);
});
