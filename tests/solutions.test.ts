import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { countLine, isOwnFirst, pickByKey, pickHref, PICKS, pickSearch, stackOf, strength, suggest, TOOLS, TOPIC_GROUPS, TOPICS } from "../src/lib/home/signals.ts";
import { FACES, facesFor, PLANNED, SIGNAL_GROUPS, SIGNAL_PAGES, signalPage } from "../src/lib/signalPages.ts";
import { GROUPS, solutionBySlug, SOLUTIONS } from "../src/lib/solutions.ts";
import { ROLES } from "../src/lib/taxonomy.ts";

test("topics are listed once and can be looked up", () => {
  assert.equal(new Set(TOPICS.map((t) => t.toLowerCase())).size, TOPICS.length);
  assert.equal(TOPIC_GROUPS.flatMap((g) => g.topics).length, TOPICS.length);
});

test("every solution page has what it needs", () => {
  assert.equal(new Set(SOLUTIONS.map((s) => s.slug)).size, SOLUTIONS.length, "no address twice");
  for (const g of GROUPS) assert.ok(SOLUTIONS.some((s) => s.group === g.key), g.key);
  for (const s of SOLUTIONS) {
    assert.ok(existsSync(new URL(`../public/home/${s.photo}.webp`, import.meta.url)), `${s.slug}: photo ${s.photo}`);
    for (const [key] of s.clues) assert.ok(pickByKey(key), `${s.slug}: no search called ${key}`);
    for (const r of s.related) assert.ok(r !== s.slug && solutionBySlug(r), `${s.slug}: related page ${r}`);
    assert.ok(s.steps.length === 4 && s.clues.length === 4 && s.faq.length >= 3, s.slug);
  }
  assert.equal(solutionBySlug("nope"), null);
});

test("every signals page has what it needs", () => {
  assert.equal(new Set(SIGNAL_PAGES.map((s) => s.slug)).size, SIGNAL_PAGES.length, "no address twice");
  for (const g of SIGNAL_GROUPS) assert.ok(SIGNAL_PAGES.some((s) => s.group === g.key), g.key);
  for (const s of SIGNAL_PAGES) {
    assert.ok(existsSync(new URL(`../public/home/${s.photo}.webp`, import.meta.url)), `${s.slug}: photo ${s.photo}`);
    for (const key of s.clues) assert.ok(pickByKey(key), `${s.slug}: no search called ${key}`);
    for (const r of s.related) assert.ok(r !== s.slug && signalPage(r), `${s.slug}: related signal ${r}`);
    assert.ok(solutionBySlug(s.solution), `${s.slug}: solution ${s.solution}`);
    const { top, middle } = facesFor(s.slug);
    assert.equal(new Set([s.photo, top.photo, middle.photo]).size, 3, `${s.slug}: the same photo twice`);
    assert.ok(s.clues.length >= 3 && s.act.length === 3 && s.related.length === 3, s.slug);
  }
  for (const f of FACES) assert.ok(existsSync(new URL(`../public/home/${f.photo}.webp`, import.meta.url)), f.photo);
  assert.ok(PLANNED.every((p) => !SIGNAL_PAGES.some((s) => s.name === p.name)), "a planned signal has no page");
});

test("a search and the page it links to use the same filters", () => {
  const leaders = pickByKey("leaders-sales")!, role = pickByKey("role-devops")!;
  assert.equal(pickHref(leaders), "/jobs?category=sales&level=director,executive");
  assert.deepEqual(pickSearch(leaders).level, ["director", "executive"]);
  assert.equal(pickHref(role), "/jobs?role=devops");
  assert.equal(pickSearch(role).role, "devops");
  for (const p of PICKS) if (p.role) assert.ok(ROLES.some((r) => r.slug === p.role && r.category === p.category), p.key);
});

test("a live count reads well for every kind of search", () => {
  assert.equal(countLine(pickByKey("soc-2")!, 2075), "2,075 live jobs mention SOC 2");
  assert.equal(countLine(pickByKey("soc-2")!, 1), "1 live job mentions SOC 2");
  assert.equal(countLine(pickByKey("role-sales_ops")!, 310), "310 live sales operations jobs");
  assert.equal(countLine(pickByKey("role-devops")!, 12), "12 live DevOps and SRE jobs");
  assert.equal(countLine(pickByKey("leaders-sales")!, 40), "40 live jobs for sales leaders");
  assert.equal(countLine(pickByKey("soc-2")!, 0), null);
});

test("a company making its own first hire comes before one asking for the experience", () => {
  const q = (before: string) => ({ before, match: "first sales hire", after: "" });
  for (const s of ["Ownership: As our ", "You'll be the ", "You will be our very ", "This person will be "]) assert.ok(isOwnFirst(q(s)), s);
  for (const s of ["Previous founder, early operator, or ", "Experience as a ", "Prior experience as the ", "You have been the ", "Experience being the ", "at a startup, ideally as the "]) assert.ok(!isOwnFirst(q(s)), s);
  assert.equal(isOwnFirst(null), false);
});

test("no animation name is used by two style files", () => {
  const names = ["home.css", "pages.css", "figure.css"].flatMap((f) => [...readFileSync(new URL(`../src/components/home/${f}`, import.meta.url), "utf8").matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
  assert.equal(new Set(names).size, names.length, names.join(" "));
});

test("links to a lookup in pages and menus go to a search that exists", () => {
  for (const f of ["src/components/SiteMenu.tsx", "src/app/(site)/data/tech-stack/page.tsx", "src/app/(site)/data/buying-signals/page.tsx", "src/app/(site)/data/jobs/page.tsx"]) {
    const text = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    for (const [, key] of text.matchAll(/\?(?:pick|signal)=([a-z0-9_-]+)/g)) assert.ok(pickByKey(key), `${f}: ${key}`);
  }
});

test("suggestions start with names that begin with what was typed", () => {
  const names = TOOLS.map((t) => t.name);
  assert.equal(suggest(names, "kub")[0], "Kubernetes");
  assert.deepEqual(suggest(names, "  "), []);
  assert.deepEqual(suggest(names, "zzz"), []);
  assert.deepEqual(suggest(["Cloud migration", "Migration tools"], "migr"), ["Migration tools", "Cloud migration"]);
  assert.ok(suggest(names, "a").length <= 7);
});

test("a company's tools are counted once per post, without its own product", () => {
  const posts = [
    { title: "Engineer", slug: "a", description: "We use Snowflake and Snowflake. HubSpot is ours." },
    { title: "Analyst", slug: "b", description: "Knows Snowflake and Tableau." },
    { title: "Empty", slug: "c", description: null },
  ];
  const tools = stackOf("HubSpot", posts);
  assert.deepEqual(tools.map((t) => [t.name, t.posts]), [["Snowflake", 2], ["Tableau", 1]]);
  assert.equal(tools[0].quote?.match, "Snowflake");
  assert.equal(tools[0].job.slug, "a");
  assert.deepEqual([1, 2, 4, 5].map(strength), ["One mention", "Good sign", "Good sign", "Strong sign"]);
});
