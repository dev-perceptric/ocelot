import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { asQuery, BOARDS, jobsHref, KINDS, pickByKey, quoteFor, TOOL_GROUPS, TOOLS, toolsIn } from "../src/lib/home/signals.ts";
import { CATEGORIES } from "../src/lib/taxonomy.ts";

test("every tool and job board on the home page has its logo file, and no logo is left over", () => {
  const used = [...TOOLS, ...BOARDS].map((t) => t.logo);
  for (const f of used) assert.ok(existsSync(new URL(`../public/tools/${f}`, import.meta.url)), f);
  assert.deepEqual(readdirSync(new URL("../public/tools", import.meta.url)).filter((f) => !used.includes(f)), []);
  assert.equal(new Set(TOOLS.map((t) => t.name)).size, TOOLS.length, "no tool twice");
  assert.ok(TOOL_GROUPS.every((g) => g.tools.length >= 6));
});

test("the panel's searches have their own keys, and only real job areas", () => {
  const picks = KINDS.flatMap((k) => k.picks);
  assert.equal(new Set(picks.map((p) => p.key)).size, picks.length);
  for (const p of picks) {
    assert.equal(pickByKey(p.key), p);
    assert.ok(p.q ? !p.category : CATEGORIES.some((c) => c.slug === p.category), p.label);
  }
  assert.equal(pickByKey("anything else"), null);
  assert.equal(pickByKey(null), null);
});

test("several words are searched in order", () => {
  assert.equal(asQuery("HubSpot"), "HubSpot");
  assert.equal(asQuery("SOC 2"), '"SOC 2"');
  assert.equal(jobsHref("Power BI"), "/jobs?q=%22Power%20BI%22");
});

test("tools are found as whole words", () => {
  assert.deepEqual(toolsIn("Own HubSpot and our Salesforce sync. We use power bi, and dbt."), ["Salesforce", "HubSpot", "Power BI", "dbt"]);
  assert.deepEqual(toolsIn("Sapphire lasers, and a slacker's guide"), [], "not inside other words");
});

test("a quote is the sentence the word was found in", () => {
  const text = "About us\n\nWe make ovens.\n\n• Run HubSpot workflows and reports. Work with sales every week.";
  assert.deepEqual(quoteFor(text, "hubspot"), { before: "Run ", match: "HubSpot", after: " workflows and reports." });
  assert.equal(quoteFor("We use Hubspotting tools", "HubSpot"), null);
  assert.equal(quoteFor("You'd be our first-marketing hire here", "first marketing hire")?.match, "first-marketing hire");
  assert.equal(quoteFor("", "HubSpot"), null);
});

test("a long sentence is cut around the word, at whole words", () => {
  const q = quoteFor(`${"alpha beta ".repeat(40)}Snowflake ${"gamma delta ".repeat(40)}`, "Snowflake", 120)!;
  assert.equal(q.match, "Snowflake");
  assert.ok(q.before.startsWith("… ") && q.after.endsWith(" …"));
  assert.ok((q.before + q.match + q.after).length <= 126, String((q.before + q.match + q.after).length));
  assert.ok(/^… (alpha|beta) /.test(q.before) && /(gamma|delta) …$/.test(q.after));
});
