import { test } from "node:test";
import assert from "node:assert/strict";
import { goneFrom, recheckNow, savedRef, workdayRef } from "../src/lib/ats/plan.ts";
import { READERS, type Get } from "../src/lib/ats/readers.ts";
import { RateLimited } from "../src/lib/ats/pace.ts";

const DAY = 86_400_000;
const live = (...refs: string[]) => refs.map((ref) => ({ id: ref, ref, external_id: `x${ref}`, status: "published" }));

test("a saved Workday job is matched to its line on the list", () => {
  const list = "/job/München/Sales-Manager_JR1";
  assert.equal(savedRef("workday", { external_id: "abc", apply_url: "https://acme.wd1.myworkdayjobs.com/en-US/Jobs/job/M%C3%BCnchen/Sales-Manager_JR1?x=1" }), workdayRef(list));
  assert.equal(savedRef("breezy", { external_id: "abc", apply_url: "https://acme.breezy.hr/p/abc" }), "abc");
  assert.equal(workdayRef("/job/100%-remote/A_1"), "/job/100%-remote/A_1", "an address that isn't encoded right is kept as it is");
});

test("only jobs missing from a whole list are gone", () => {
  const read = { listed: ["1", "2"], complete: true, waiting: [] };
  assert.deepEqual(goneFrom(live("1", "2", "3"), read, new Set()).map((j) => j.id), ["3"]);
  assert.deepEqual(goneFrom(live("1", "2", "3"), { ...read, complete: false }, new Set()), [], "part of a list closes nothing");
  assert.deepEqual(goneFrom(live("3"), read, new Set(["x3"])), [], "opened under a new address");
});

test("a Workday job with a new title isn't closed while its page waits to be opened", () => {
  const read = { listed: ["/job/Austin/New-Title_JR7"], complete: true, waiting: ["/job/Austin/New-Title_JR7"] };
  assert.deepEqual(goneFrom(live("/job/Austin/Old-Title_JR7"), read, new Set()), []);
  assert.equal(goneFrom(live("/job/Austin/Old-Title_JR8"), read, new Set()).length, 1);
});

test("each saved job is looked at again once every two weeks, spread over the days", () => {
  const refs = Array.from({ length: 1400 }, (_, i) => `job-${i}`);
  const perDay = Array.from({ length: 14 }, (_, d) => refs.filter((r) => recheckNow(r, d * DAY + 1, 24)).length);
  assert.equal(perDay.reduce((a, b) => a + b), 1400);
  assert.ok(Math.max(...perDay) < 160, `spread evenly: ${perDay}`);
});

// A Workday stand-in with `n` jobs in families, that never gives more than 2,000 for one search.
const workday = (families: Record<string, number>, onPage: (page: number) => void = () => {}): Get => {
  const jobs = Object.entries(families).flatMap(([f, n]) => Array.from({ length: n }, (_, i) => ({ f, title: `Job ${i}`, externalPath: `/job/X/Job_${f}${i}` })));
  let page = 0;
  return async (_url, init) => {
    onPage(page++);
    const { offset, appliedFacets } = init!.post as { offset: number; appliedFacets: { fam?: string[] } };
    const hits = jobs.filter((j) => !appliedFacets.fam || appliedFacets.fam.includes(j.f)).slice(0, 2000);
    const from = offset >= hits.length ? 0 : offset;
    return { total: offset ? 0 : hits.length, jobPostings: hits.slice(from, from + 20), facets: [{ facetParameter: "fam", values: Object.entries(families).map(([id, count]) => ({ id, count })) }] };
  };
};
const list = (get: Get) => READERS.workday("acme.wd1.Jobs", { get, wanted: () => true, all: true, need: () => "no" });

test("a Workday board is read to the end, though the total is on the first page only", async () => {
  const r = await list(workday({ a: 1873 }));
  assert.deepEqual([r.listed.length, r.complete], [1873, true]);
});

test("a Workday board that stops at 2,000 is read one job family at a time", async () => {
  const r = await list(workday({ a: 1500, b: 1200, c: 30 }));
  assert.deepEqual([r.listed.length, r.complete], [2730, true]);
  const big = await list(workday({ a: 2600, b: 100 }));
  assert.deepEqual([big.listed.length, big.complete], [2100, false], "a family over 2,000 isn't whole");
});

test("a Workday board that shrinks while it's read isn't taken as whole", async () => {
  let gone = false;
  const base = workday({ a: 60 });
  const get: Get = async (url, init) => {
    const page = await base(url, init) as { jobPostings: unknown[] };
    if ((init!.post as { offset: number }).offset === 40) { gone = true; page.jobPostings.pop(); }
    return page;
  };
  const r = await list(get);
  assert.ok(gone && !r.complete);
});

test("a look at a Workday board reads one page of its list and says there's more", async () => {
  let pages = 0;
  const get = (jobs: number): Get => async (url, init) => {
    if (!init?.post) return { jobPostingInfo: { id: url.split("_").pop(), title: "Job" } };
    pages++;
    const { offset } = init.post as { offset: number };
    return { total: jobs, jobPostings: Array.from({ length: Math.min(20, jobs - offset) }, (_, i) => ({ title: "Job", externalPath: `/job/Austin/Job_${offset + i}` })) };
  };
  const look = (jobs: number) => READERS.workday("acme.wd1.Jobs", { get: get(jobs), wanted: () => true, all: true, maxNew: 12, look: true });
  const big = await look(500);
  assert.deepEqual([pages, big.jobs.length, big.listed.length, big.waiting.length, big.complete], [1, 12, 20, 8, false]);
  const small = await look(5);
  assert.deepEqual([small.jobs.length, small.complete], [5, true]);
});

test("new jobs are opened first, up to the limit; saved ones only when it's their day", async () => {
  const opened: string[] = [];
  const get: Get = async (url) => {
    if (url.endsWith("/list")) return { result: Array.from({ length: 10 }, (_, i) => ({ id: i, jobOpeningName: `Job ${i}` })) };
    opened.push(url.split("/").at(-2)!);
    return { result: { jobOpening: { jobOpeningName: "Job", description: "x" } } };
  };
  const need = (ref: string) => (Number(ref) < 5 ? "new" : ref === "9" ? "again" : "no") as "new" | "again" | "no";
  const r = await READERS.bamboohr("acme", { get, wanted: () => true, need, maxNew: 3, name: false });
  assert.deepEqual(opened, ["0", "1", "2", "9"]);
  assert.deepEqual([r.listed.length, r.waiting], [10, ["3", "4"]]);
});

test("being told to slow down keeps what was read and leaves the rest for later", async () => {
  let n = 0;
  const get: Get = async (url) => {
    if (url.endsWith("/list")) return { result: Array.from({ length: 30 }, (_, i) => ({ id: i, jobOpeningName: `Job ${i}` })) };
    if (++n > 6) throw new RateLimited("bamboohr");
    return { result: { jobOpening: { jobOpeningName: "Job", description: "x" } } };
  };
  const r = await READERS.bamboohr("acme", { get, wanted: () => true, name: false });
  assert.equal(r.jobs.length, 6);
  assert.equal(new Set(r.waiting).size, 24);
  assert.ok(n <= 10, "the rest isn't asked for");
});

test("Jobvite's Show More pages are followed", async () => {
  const row = (i: number) => `<td class="jv-job-list-name"> <a href="/acme/job/j${i}">Job ${i}</a></td><td class="jv-job-list-location">Austin, TX</td>`;
  const rows = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => row(a + i)).join("");
  const get: Get = async (url) => {
    const u = new URL(url);
    if (u.pathname.endsWith("/jobs")) return `${rows(0, 15)}<a href="/acme/search?c=Product+Support&p=0">Show More</a>`;
    assert.equal(u.searchParams.get("c"), "Product Support");
    const p = Number(u.searchParams.get("p"));
    return rows(p * 50, Math.min((p + 1) * 50, 63));
  };
  const r = await READERS.jobvite("acme", { get, wanted: () => true, need: () => "no" });
  assert.deepEqual([r.listed.length, r.complete], [63, true]);
});
