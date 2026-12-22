import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BOARDS, TOOLS } from "../src/lib/home/signals.ts";
import { dueTerms, SIGNAL_TERMS, termId, termOf, TERMS, termsIn, TOOL_TERMS } from "../src/lib/terms.ts";

const DAY = 86_400_000;

test("every tool, topic and signal has its own id, and a word to look for", () => {
  assert.equal(new Set(TERMS.map((t) => `${t.kind} ${t.id}`)).size, TERMS.length);
  for (const t of TERMS) {
    assert.match(t.id, /^[a-z0-9_]+$/, t.name);
    assert.ok(t.words.length || ["growing_team", "new_leader"].includes(t.id), `${t.name} has no words`);
  }
  for (const s of SIGNAL_TERMS) assert.ok(s.line, `${s.name} needs a line that says what it means`);
});

test("the tools on the website are all in the API", () => {
  for (const t of TOOLS) assert.ok(TOOL_TERMS.some((x) => x.name === t.name || x.words.includes(t.name)), t.name);
});

test("customers use the ids, so the well-known ones never change", () => {
  for (const [kind, id, name] of [["tool", "salesforce", "Salesforce"], ["tool", "power_bi", "Power BI"], ["tool", "dotnet", ".NET"], ["topic", "soc_2", "SOC 2"], ["signal", "first_hire", "First hire in a team"]] as const) {
    assert.equal(termOf(kind, id)?.name, name);
  }
  assert.equal(termId("Power BI"), "power_bi");
});

test("a post's tools and topics are found as whole words, and other meanings are left out", () => {
  assert.deepEqual(termsIn("You'll use Salesforce, Power BI and dbt to get us through SOC 2."), { tools: ["salesforce", "power_bi", "dbt"], topics: ["soc_2"] });
  assert.deepEqual(termsIn("A salesforceful person who likes javascripting."), { tools: [], topics: [] });
  assert.deepEqual(termsIn("Un tableau de bord pour chaque équipe."), { tools: [], topics: [] });
  assert.deepEqual(termsIn(""), { tools: [], topics: [] });
});

test("each term is looked for about once a day, new and changed ones first", () => {
  const now = Date.parse("2026-12-22T12:00:00Z");
  const run = (t: (typeof TERMS)[number], ago: number, words = [...t.words, ...t.not]) => ({ kind: t.kind, term: t.id, words, done_at: new Date(now - ago).toISOString() });
  assert.equal(dueTerms([], now).length, TERMS.length);
  assert.equal(dueTerms(TERMS.map((t) => run(t, DAY / 2)), now).length, 0);
  const runs = TERMS.map((t, i) => (i === 0 ? run(t, DAY * 2) : i === 1 ? run(t, DAY) : i === 2 ? run(t, 60_000, ["an older word"]) : run(t, 60_000)));
  assert.deepEqual(dueTerms(runs, now).map((t) => t.id), [TERMS[2].id, TERMS[0].id, TERMS[1].id]);
});

test("job boards named as the company are left out of company data", () => {
  const sql = readFileSync(new URL("../supabase/migrations/071_company_data.sql", import.meta.url), "utf8");
  const names = sql.match(/any \('\{(greenhouse[^}]+)\}'\)/)![1].split(",");
  for (const b of BOARDS) assert.ok(names.includes(b.name.toLowerCase()), b.name);
});
