import assert from "node:assert/strict";
import { test } from "node:test";
import { withoutContacts } from "../src/lib/dataApi/contacts.ts";
import { Gate, Rate } from "../src/lib/dataApi/limits.ts";
import { readIds, readSearch, writeNext } from "../src/lib/dataApi/request.ts";
import { toJob } from "../src/lib/dataApi/shape.ts";
import { lastDays, topOf } from "../src/lib/dataApi/usage.ts";

const ID = "0019c568-e005-4724-8ec4-3895f74f9d6e";
const bad = (body: unknown) => { const r = readSearch(body); return r.ok ? "accepted" : r.message; };
const good = (body: unknown) => { const r = readSearch(body); assert.ok(r.ok, r.ok ? "" : r.message); return r.value; };

test("job text: emails and phone numbers are taken out", () => {
  for (const [from, to] of [
    ["Write to jobs@6sense.com.", "Write to [email removed]."],
    ["(recruitment@voxmedia.com).", "([email removed])."],
    ["发送至邮箱：hrcn@vcentertainment.com", "发送至邮箱：[email removed]"],
    ["accommodations[at]coinbase.com", "[email removed]"],
    ["Relations at 215-686-4670 or", "Relations at [phone removed] or"],
    ["please call 1-800-964-9793 and", "please call [phone removed] and"],
    ["call us at (916) 944-2077.", "call us at [phone removed]."],
    ["call 630.969.7000 and", "call [phone removed] and"],
    ["Telefonnummer +49 (0)171 717 2996.", "Telefonnummer [phone removed]."],
    ["Mobil: +49 157 58274409Mail", "Mobil: [phone removed]Mail"],
    ["via 040 – 294 94 94.", "via [phone removed]."],
    ["unter Fon 0201 897-3501, fall", "unter Fon [phone removed], fall"],
    ["call on 0437 079 112 or", "call on [phone removed] or"],
    ["telephone 01983 811099 ext 6", "telephone [phone removed] ext 6"],
    ["Tel: 0711 78805-7041", "Tel: [phone removed]"],
  ]) assert.equal(withoutContacts(from), to);
});

test("job text: pay, dates, numbers and links stay", () => {
  for (const same of [
    "Salary: $150,594 - 219,616 per year", "between 4,583.3 – 6,600.0", "Range: $135,000 - 150,000", "$75000 - 90000", "Vergütung: 3.000-3.600€ pro Monat",
    "zum 01.09.2027 einen", "bis 16.12.2026, 23:59", "nächsten Schichten (08.00-20.00 Uhr)", "12/25/2026", "Posting Number: 2026-0418", "2024-2025", "NIST 800-63-3 IAL2",
    "a 401(k) and 24/7 support", "5,000,000 users in 2026", "https://www.linkedin.com/in/sofia-krauss-117866313/", "https://x.com/story-301-544-9470.html",
    "medium.com/@ocelot", "holidays in 2021\n\n- 8 fully paid days", "Industriestraße 62\n70565 Stuttgart",
  ]) assert.equal(withoutContacts(same), same);
});

test("search: reads every filter into what the database takes", () => {
  const v = good({
    words: " salesforce ", company: ID, countries: ["ca", "US"], city: "munich", region: "US-TX", workplaces: ["remote"], areas: ["sales"], role: null, industry: null,
    levels: ["senior"], types: ["full_time"], has_pay: true, min_pay: 80000, no_agencies: true,
    first_seen_after: "2026-12-15", first_seen_before: "2026-12-20T10:00:00+07:00", posted_after: "2026-12-01", limit: 50,
  });
  assert.equal(v.limit, 50);
  assert.deepEqual(v.filters, {
    p_words: "salesforce", p_company: ID, p_countries: ["CA", "US"], p_city: "munich", p_region: "US-TX", p_workplaces: ["remote"], p_areas: ["sales"],
    p_levels: ["senior"], p_types: ["full_time"], p_has_pay: true, p_min_pay: 80000, p_no_agencies: true,
    p_seen_after: "2026-12-15T00:00:00.000Z", p_seen_before: "2026-12-20T03:00:00.000Z", p_posted_after: "2026-12-01",
  });
  assert.deepEqual(good({}), { filters: {}, limit: 25, after: null });
});

test("search: a mistake is explained, so nobody pays for the wrong jobs", () => {
  assert.match(bad({ country: "CA" }), /"country" isn't a filter.*countries/);
  assert.match(bad({ colour: "red" }), /"colour" isn't a filter/);
  assert.match(bad({ countries: "CA" }), /countries has to be a list/);
  assert.match(bad({ countries: [] }), /countries is empty/);
  assert.match(bad({ countries: ["XX"] }), /"XX".*countries.*\/v1\/lists/);
  assert.match(bad({ areas: ["toString"] }), /"toString"/);
  assert.match(bad({ words: 5 }), /words has to be text/);
  assert.match(bad({ words: "a\u0000b" }), /words/);
  assert.match(bad({ words: "x".repeat(101) }), /100/);
  assert.match(bad({ company: "acme" }), /company.*\/v1\/companies/);
  assert.match(bad({ has_pay: "yes" }), /true or false/);
  assert.match(bad({ min_pay: -1 }), /min_pay/);
  for (const d of ["yesterday", "2026-02-30", "2026-12-15T10:00:00", "0001-01-01", "2026-13-01"]) assert.match(bad({ first_seen_after: d }), /first_seen_after/, d);
  assert.match(bad({ posted_after: "2026-12-15T10:00:00Z" }), /posted_after/);
  for (const limit of [0, 101, 2.5, "10"]) assert.match(bad({ limit }), /1 to 100/);
  for (const next of ["nope", "", writeNext("2026-12-15", "x"), 7]) assert.match(bad({ next }), /next/);
  for (const body of [null, [], "words", 3]) assert.match(bad(body), /JSON object/);
});

test("search: next carries the exact place, to the microsecond", () => {
  const at = "2026-12-22T14:39:03.977123+00:00";
  assert.deepEqual(good({ next: writeNext(at, ID) }).after, { at, id: ID });
});

test("status: takes up to 1,000 ids, each once", () => {
  assert.deepEqual(readIds({ ids: [ID, ID.toUpperCase()] }), { ok: true, value: [ID] });
  for (const body of [{}, { ids: [] }, { ids: "x" }, { ids: ["x"] }, { ids: Array(1001).fill(ID) }, { jobs: [ID] }]) assert.equal(readIds(body).ok, false);
});

test("a job in the shape customers get", () => {
  const row = {
    id: ID, title: "Rep", description: "Call 215-686-4670", status: "published", posted_at: "2026-12-14", published_at: "2026-12-16T09:12:00.5+00:00", closed_at: null,
    workplace: "hybrid", office_places: ["munich"], office_regions: [], eligible_countries: ["DE"], category: "sales", role: null, seniority: "mid", employment_type: "full_time",
    salary_min: null, salary_max: 95000, salary_currency: "EUR", salary_period: "year", apply_url: "https://a.test/apply", source_url: "https://a.test/1",
    org: { id: "o", name: "Acme", website: null, industry: null },
  };
  const job = toJob(row, true);
  assert.deepEqual(job, {
    id: ID, title: "Rep", status: "open", posted_at: "2026-12-14", first_seen_at: "2026-12-16T09:12:00Z", closed_at: null,
    company: { id: "o", name: "Acme", website: null, industry: null }, workplace: "hybrid", places: ["Munich"], regions: [], countries: ["DE"],
    area: "sales", role: null, level: "mid", type: "full_time", pay: { min: null, max: 95000, currency: "EUR", period: "year" },
    description: "Call [phone removed]", url: "https://a.test/1", apply_url: "https://a.test/apply",
  });
  assert.equal(toJob(row, false).description, null);
  assert.equal(toJob({ ...row, salary_max: null }, true).pay, null);
  assert.equal(toJob({ ...row, status: "expired" }, true).status, "closed");
});

test("speed limit: so many a second, then a wait, and accounts don't share", () => {
  let now = 0;
  const r = new Rate(() => now);
  assert.deepEqual([r.take("a", 2), r.take("a", 2)].map((x) => [x.ok, x.left]), [[true, 1], [true, 0]]);
  assert.equal(r.take("a", 2).ok, false);
  assert.equal(r.take("b", 2).ok, true);
  now += 500;
  assert.equal(r.take("a", 2).ok, true);
  assert.equal(r.take("a", 2).ok, false);
  now += 60_000;
  assert.equal(r.take("a", 2).left, 1);
});

test("gate: a few at once per account, a few in all, the rest wait their turn", async () => {
  const gate = new Gate({ each: 2, all: 3, waiting: 1 });
  const done: (() => void)[] = [];
  const work = () => new Promise<string>((r) => done.push(() => r("ok")));
  const a1 = gate.run("a", work), a2 = gate.run("a", work);
  await assert.rejects(gate.run("a", work), { message: "too_many" });
  const b1 = gate.run("b", work), b2 = gate.run("b", work);
  await assert.rejects(gate.run("c", work), { message: "busy" });
  assert.equal(done.length, 3, "the fourth waits");
  done.shift()!();
  assert.equal(await a1, "ok");
  await new Promise((r) => setTimeout(r));
  assert.equal(done.length, 3, "and starts when one ends");
  while (done.length) done.shift()!();
  await Promise.all([a2, b1, b2]);
  await assert.rejects(gate.run("a", async () => { throw new Error("x"); }), { message: "x" });
  assert.equal(await gate.run("a", async () => "free again"), "free again");
});

test("use by day: every day has a place, also the quiet ones", () => {
  const rows = [{ day: "2026-12-01", credits: 5, jobs: 9, calls: 3 }, { day: "2026-11-29", credits: 0, jobs: 2, calls: 1 }, { day: "2026-10-01", credits: 99, jobs: 99, calls: 99 }];
  const days = lastDays(rows, 4, new Date("2026-12-01T23:59:00Z"));
  assert.deepEqual(days.map((d) => [d.day, d.credits, d.jobs, d.calls]), [["2026-11-28", 0, 0, 0], ["2026-11-29", 0, 2, 1], ["2026-11-30", 0, 0, 0], ["2026-12-01", 5, 9, 3]]);
});

test("the chart's top line is a round number that fits the busiest day", () => {
  for (const [most, top] of [[0, 4], [1, 4], [4, 4], [5, 10], [47, 50], [50, 50], [51, 100], [101, 200], [1999, 2000], [2100, 5000], [180_000, 200_000]]) assert.equal(topOf(most), top, String(most));
  for (const n of [1, 7, 33, 512, 9_999]) assert.ok(Number.isInteger(topOf(n) / 2), "and half of it is a whole number");
});
