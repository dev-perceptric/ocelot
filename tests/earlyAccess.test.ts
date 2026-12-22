import assert from "node:assert/strict";
import { test } from "node:test";
import { readAsk } from "../src/lib/earlyAccess.ts";

const form = (o: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x);
  return f;
};

test("an early access form is tidied before it's saved", () => {
  assert.deepEqual(readAsk(form({ email: " Buyer@Data.test ", company: " Data Co ", uses: ["api", "api", "everything", "crm"], note: "" })),
    { ask: { email: "buyer@data.test", company: "Data Co", uses: ["api", "crm"], note: null } });
});

test("a missing or broken email is explained", () => {
  for (const email of ["", "name", "name@", "a b@c.test", `${"a".repeat(260)}@c.test`]) assert.ok("error" in readAsk(form({ email })), email);
});

test("long answers are cut to what the table takes", () => {
  const r = readAsk(form({ email: "a@b.test", company: "x".repeat(500), note: "y".repeat(5000) }));
  assert.ok("ask" in r && r.ask.company?.length === 120 && r.ask.note?.length === 1000);
});
