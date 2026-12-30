import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { allText, readPage, searchList, textOf } from "../src/lib/apiDocs/content.ts";
import { find } from "../src/lib/apiDocs/find.ts";
import { inline, parse, plain } from "../src/lib/apiDocs/markdown.ts";
import { openapi } from "../src/lib/apiDocs/openapi.ts";
import { PAGES, pathOf } from "../src/lib/apiDocs/pages.ts";
import { pretty, samples } from "../src/lib/apiDocs/samples.ts";
import { CALLS, COMPANY_FACTS, COMPANY_FIELDS, COMPANY_FILTERS, ERRORS, EXAMPLE_COMPANY, EXAMPLE_JOB, HEADERS, JOB_FIELDS, JOB_FILTERS, JOB_ROW, NEXT_TEXT, PAGE_FILTERS, type Field, type Filter } from "../src/lib/apiDocs/spec.ts";
import { toCompany } from "../src/lib/dataApi/company.ts";
import { COMPANY_FILTER_NAMES, FILTER_NAMES, readCompanySearch, readIds, readSearch, readSites, writeNext } from "../src/lib/dataApi/request.ts";
import { toJob } from "../src/lib/dataApi/shape.ts";

// The docs and the API have to say the same thing. When one of these fails, the API changed and the docs didn't, or the
// other way around: src/lib/apiDocs/spec.ts is where the docs' side is written.
const server = readFileSync(new URL("../src/lib/dataApi/server.ts", import.meta.url), "utf8");
const sorted = (x: string[]) => [...x].sort();
const names = (list: { name: string }[]) => sorted(list.map((x) => x.name));

test("every filter is in the docs, and every filter in the docs exists", () => {
  assert.deepEqual(names(JOB_FILTERS), sorted(FILTER_NAMES));
  assert.deepEqual(names([...COMPANY_FILTERS, ...JOB_FILTERS.filter((f) => f.name !== "company")]), sorted(COMPANY_FILTER_NAMES));
});

test("the API takes every example in the docs", () => {
  const send = (f: Filter) => ({ ...(f.name === "new_since" ? { tools: ["salesforce"] } : {}), [f.name]: f.example });
  for (const f of [...JOB_FILTERS, ...PAGE_FILTERS]) assert.deepEqual([f.name, readSearch(send(f)).ok], [f.name, true]);
  for (const f of [...COMPANY_FILTERS, ...PAGE_FILTERS]) assert.deepEqual([f.name, readCompanySearch(send(f)).ok], [f.name, true]);
  for (const c of CALLS) if (c.send) {
    const read = c.id === "checkJobs" ? readIds : c.id === "matchCompanies" ? readSites : c.path.startsWith("/jobs") ? readSearch : readCompanySearch;
    assert.equal(read(c.send).ok, true, c.id);
  }
  assert.equal(NEXT_TEXT, writeNext(JOB_ROW.published_at!, JOB_ROW.id));
});

test("the API takes every search written out in a table or a sentence", () => {
  let seen = 0;
  for (const p of PAGES) for (const m of readFileSync(new URL(`../content/api-docs/${p.slug || "index"}.md`, import.meta.url), "utf8").matchAll(/`(\{ "[^`]+ \})`/g)) {
    const send = JSON.parse(m[1].replace("COMPANY_ID", JOB_ROW.org!.id)), read = (p.slug === "search-companies" ? readCompanySearch : readSearch)(send);
    assert.ok(read.ok, `${p.slug}: ${m[1]} ${read.ok ? "" : read.message}`);
    seen++;
  }
  assert.ok(seen >= 8);
});

// The names in an answer, all the way down. Lists show their first one.
const same = (value: unknown, fields: Field[], at: string) => {
  assert.deepEqual(Object.keys(value as object), fields.map((f) => f.name), at);
  for (const f of fields) {
    const v = (value as Record<string, unknown>)[f.name], where = `${at}.${f.name}`;
    if (v === null) { assert.ok(f.empty, `${where} is null, and the docs don't say it can be`); continue; }
    assert.equal(Array.isArray(v), Boolean(f.list), where);
    for (const one of f.list ? v as unknown[] : [v]) {
      if (f.of) same(one, f.of, where);
      else assert.equal(typeof one, { "whole number": "number", number: "number", "true or false": "boolean" }[f.kind as string] ?? "string", where);
      if (f.words) assert.ok(f.words.includes(one as string), `${where}: ${one}`);
    }
  }
};
test("the example job and company are what the API makes of their rows, with every field explained", () => {
  assert.deepEqual(toJob(JOB_ROW, true), EXAMPLE_JOB);
  const texts = new Map([[JOB_ROW.id, JOB_ROW.description]]);
  assert.deepEqual(toCompany(COMPANY_FACTS, texts, (t) => t.kind === "tool"), EXAMPLE_COMPANY);
  same(EXAMPLE_JOB, JOB_FIELDS, "job");
  same(EXAMPLE_COMPANY, COMPANY_FIELDS, "company");
  for (const c of CALLS) same(c.answer, c.gives, c.id);
  const whole = toCompany(COMPANY_FACTS, texts, () => true), shown = (CALLS.find((c) => c.id === "getCompany")!.answer as { company: typeof whole }).company;
  assert.deepEqual(whole, shown);
});

test("every call, error and header of the API is in the docs, and nothing else", () => {
  const table = /const CALLS[^{]+\{([\s\S]+?)\n\};/.exec(server)![1];
  const calls = [...table.matchAll(/(?:"([\w/*-]+)"|(\w+)): \{ (GET|POST):/g)].map((m) => `${m[3]} /${(m[1] ?? m[2]).replace("*", "{id}")}`);
  assert.ok(calls.length >= 10);
  assert.deepEqual(sorted(calls), sorted(CALLS.map((c) => `${c.method} ${c.path}`)));
  const errors = new Set([...server.matchAll(/(?:new Refusal|mistake)\((\d+), "(\w+)"/g)].map((m) => `${m[2]} ${m[1]}`));
  assert.deepEqual(sorted([...errors]), sorted(ERRORS.map((e) => `${e.code} ${e.status}`)));
  // "again" is what the docs promise about Retry-After.
  for (const e of ERRORS) assert.equal([...server.matchAll(new RegExp(`"${e.code}", .+`, "g"))].every((m) => m[0].includes("Retry-After")), e.again, e.code);
  assert.deepEqual(sorted([...new Set([...server.matchAll(/"(X-(?:RateLimit|Daily)-\w+|Retry-After)"/g)].map((m) => m[1]))]), sorted(HEADERS.map(([h]) => h)));
});

test("every page has its words, and every file is a page", () => {
  const files = readdirSync(new URL("../content/api-docs", import.meta.url)).filter((f) => f.endsWith(".md"));
  assert.deepEqual(sorted(files), sorted(PAGES.map((p) => `${p.slug || "index"}.md`)));
  assert.equal(new Set(PAGES.map((p) => p.slug)).size, PAGES.length);
  for (const p of PAGES) {
    assert.ok(textOf(p).length > 600, p.slug);
    assert.ok(p.about.length <= 160, `${p.slug}: ${p.about.length} characters`);
    const heads = readPage(p).flatMap((b) => (b.kind === "heading" ? [b.id] : []));
    assert.equal(new Set(heads).size, heads.length, `${p.slug} has a heading twice`);
  }
  for (const c of CALLS) assert.ok(PAGES.some((p) => p.slug === c.page), c.page);
});

test("links in the docs lead somewhere", () => {
  const known = new Map(PAGES.map((p) => [pathOf(p.slug), new Set(readPage(p).flatMap((b) => (b.kind === "heading" ? [b.id] : [])))]));
  for (const e of ERRORS) known.get("/docs/api/errors")!.add(e.code);
  for (const f of JOB_FILTERS) known.get("/docs/api/search-jobs")!.add(f.name);
  for (const f of COMPANY_FILTERS) known.get("/docs/api/search-companies")!.add(f.name);
  for (const f of JOB_FIELDS) known.get("/docs/api/job-fields")!.add(f.name);
  for (const f of COMPANY_FIELDS) known.get("/docs/api/company-fields")!.add(f.name);
  const terms = readFileSync(new URL("../src/app/(site)/terms/api/page.tsx", import.meta.url), "utf8");
  known.set("/terms/api", new Set([...terms.matchAll(/^\s+id: "([\w-]+)"/gm)].map((m) => m[1])));
  const others = ["/data/account", "/pricing", "/docs/api/openapi.json"];
  const check = (href: string, from: string) => {
    if (/^(https:|mailto:)/.test(href) || others.includes(href)) return;
    const [path, hash] = href.split("#");
    assert.ok(known.has(path), `${from}: ${href}`);
    if (hash) assert.ok(known.get(path)!.has(hash), `${from}: ${href}`);
  };
  for (const p of PAGES) for (const b of readPage(p)) {
    const texts = b.kind === "text" ? [b.text] : b.kind === "list" ? b.items : b.kind === "table" ? b.rows.flat() : [];
    for (const t of texts) for (const x of inline(t)) if (x.kind === "link") check(x.href, p.slug);
  }
  for (const f of searchList()) check(f.u, "search");
  const body = readFileSync(new URL("../src/components/docs/Body.tsx", import.meta.url), "utf8");
  for (const m of body.matchAll(/"(\/docs\/api[^"$]*)"/g)) check(m[1], "Body.tsx");
});

test("search finds names, words and errors", () => {
  const all = searchList();
  assert.equal(find(all, "tools")[0].t, "tools");
  assert.equal(find(all, "min pay")[0].t, "min_pay");
  assert.ok(find(all, "429").slice(0, 3).every((f) => f.p === "Error 429"));
  assert.equal(find(all, "postman")[0].u, "/docs/api/openapi");
  assert.equal(find(all, "job board up")[0].u, "/docs/api/job-board");
  assert.deepEqual([find(all, "zzzz"), find(all, "  ")], [[], []]);
});

test("the OpenAPI file has every call, and its links inside the file work", () => {
  const doc = openapi(), text = JSON.stringify(doc);
  const calls = Object.entries(doc.paths as Record<string, Record<string, { operationId: string }>>).flatMap(([path, m]) => Object.keys(m).map((k) => `${k.toUpperCase()} ${path}`));
  assert.deepEqual(sorted(calls), sorted(CALLS.map((c) => `${c.method} ${c.path}`)));
  for (const m of text.matchAll(/"\$ref":"#\/([^"]+)"/g)) assert.ok(m[1].split("/").reduce<unknown>((x, k) => (x as Record<string, unknown>)?.[k], doc), m[1]);
});

test("one text file has every page, with whole addresses and one main heading", () => {
  const text = allText();
  for (const p of PAGES.slice(1)) assert.ok(text.includes(`# ${p.title}\n`), p.title);
  assert.doesNotMatch(text, /\]\(\/|\{\{|undefined/);
  assert.equal(text.match(/^# /gm)!.filter(Boolean).length, PAGES.length + 1 + (text.match(/^# (?:Keeps|Saves|Tells|Finds|1\.|2\.)/gm) ?? []).length);
});

test("the reader for the docs' files", () => {
  assert.deepEqual(parse("Hi {{n}}.\n\n## A `b` c's\n\n- one\n- two\n\n{{sample x {\"a\": {\"b\": 1}}}}\n\n```js title=\"T\"\nx\n\ny\n```", { n: 3 }), [
    { kind: "text", text: "Hi 3." }, { kind: "heading", level: 2, id: "a-b-cs", text: "A `b` c's" }, { kind: "list", ordered: false, items: ["one", "two"] },
    { kind: "part", name: "sample", arg: "x {\"a\": {\"b\": 1}}" }, { kind: "code", lang: "js", title: "T", code: "x\n\ny" },
  ]);
  assert.throws(() => parse("Hi {{nobody}}."), /Nothing to put/);
  assert.throws(() => parse("> quote"), /isn't something/);
  assert.equal(plain("**Bold** and [a link](/x), `code`, hello@joinocelot.com"), "Bold and a link, code, hello@joinocelot.com");
});

test("examples in each language", () => {
  assert.equal(pretty({ a: true, b: null, c: ["x"] }, "python"), '{\n  "a": True,\n  "b": None,\n  "c": ["x"],\n}');
  const [curl, js, python] = samples(CALLS[0]);
  assert.match(curl.code, /-d '\{ "words": "salesforce", "countries": \["CA"\], "limit": 5 \}'$/);
  assert.match(js.code, /JSON\.stringify\(\{ words: "salesforce", countries: \["CA"\], limit: 5 \}\)/);
  assert.match(python.code, /json=\{"words": "salesforce", "countries": \["CA"\], "limit": 5\},/);
});

// House words, for everything a reader sees in the docs.
test("the docs keep to the warm voice", () => {
  const words = PAGES.map((p) => readFileSync(new URL(`../content/api-docs/${p.slug || "index"}.md`, import.meta.url), "utf8")).join("\n") + JSON.stringify([PAGES, CALLS, ERRORS, JOB_FILTERS, COMPANY_FILTERS]);
  for (const bad of [/\bquietly\b/i, /\bsimply\b/i, /\bobviously\b/i, /\bseamless/i, /\brobust\b/i, /\bleverag/i, /\bunlock/i, /\bdelve/i, /\bfurthermore\b/i, /\bmoreover\b/i, /!!/, /—/]) assert.doesNotMatch(words, bad);
});
