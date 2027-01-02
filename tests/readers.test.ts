import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adpParts, boardHome, jobFromPage, parseMoreLink, paylocityCompany, payInText, postedDay, READERS, workdayParts, type Get, type MoreProvider } from "../src/lib/ats/readers.ts";

const fx = (f: string) => readFileSync(new URL(`fixtures/ats/more/${f}`, import.meta.url), "utf8");
const json = (f: string) => JSON.parse(fx(f));
// A stand-in for the internet: each address pattern answers with a saved page from the real board.
const fake = (routes: [RegExp, () => unknown][]): Get => async (url) => {
  const hit = routes.find(([re]) => re.test(url));
  if (!hit) throw new Error(`no route for ${url}`);
  return hit[1]();
};
const all = { wanted: () => true };

const cases: [MoreProvider, string, [RegExp, () => unknown][]][] = [
  ["workday", "salesforce.wd12.External_Career_Site", [[/\/jobs$/, () => json("workday-list.json")], [/\/job\//, () => json("workday-job.json")]]],
  ["bamboohr", "womensbeanproject", [[/\/careers\/list$/, () => json("bamboohr-list.json")], [/\/detail$/, () => json("bamboohr-job.json")], [/\/careers\/company-info$/, () => ({ result: { name: "Women's Bean Project" } })]]],
  ["breezy", "socradar", [[/\/json$/, () => json("breezy-list.json")], [/\/p\//, () => fx("breezy-job.html")]]],
  ["rippling", "15-lightyears-careers", [[/\/jobs$/, () => json("rippling-list.json")], [/\/jobs\/[0-9a-f-]+$/, () => json("rippling-job.json")]]],
  ["pinpoint", "accenture", [[/postings\.json$/, () => json("pinpoint-list.json")]]],
  ["teamtailor", "stillfrontgroup", [[/jobs\.rss$/, () => fx("teamtailor.rss")]]],
  ["personio", "flexa", [[/\/xml$/, () => fx("personio.xml")]]],
  ["jobvite", "laserfiche", [[/\/jobs$/, () => fx("jobvite-list.html")], [/\/job\//, () => fx("jobvite-job.html")]]],
  ["jazzhr", "centimark", [[/\/apply$/, () => fx("jazzhr-list.html")], [/\/apply\/[A-Za-z0-9]+\//, () => fx("jazzhr-job.html")]]],
  ["icims", "careers-cadmusgroup.icims.com", [[/\/jobs\/search/, () => fx("icims-list.html")], [/\/job\?in_iframe/, () => fx("icims-job.html")]]],
  ["oracle", "eeho.fa.us2.CX_1", [[/JobRequisitions\?/, () => json("oracle-list.json")], [/JobRequisitionDetails\?/, () => json("oracle-job.json")], [/\/sites\/CX_1$/, () => fx("oracle-site.html")]]],
  ["paylocity", "2f564c13-611a-4918-9d90-1ff54e6694be", [[/\/Jobs\/All\//, () => fx("paylocity-list.html")], [/\/Details\/\d+$/, () => fx("paylocity-job.html")]]],
  ["adp", "b4c13e31-d828-4ef8-b726-bd722e04e3e1.19000101_000001", [[/job-requisitions\?/, () => json("adp-list.json")], [/job-requisitions\/\w+\?/, () => json("adp-job.json")]]],
];

for (const [p, board, routes] of cases) {
  test(`${p}: jobs with a title, link, text and place, and the company`, async () => {
    const { jobs, company } = await READERS[p](board, { get: fake(routes), ...all });
    assert.ok(jobs.length > 0, "some jobs");
    for (const j of jobs) {
      assert.ok(j.externalId && j.title && /^https:\/\//.test(j.applyUrl), JSON.stringify(j).slice(0, 200));
      assert.ok(j.places.length || j.remote, `a place for ${j.title}`);
    }
    assert.ok(jobs.some((j) => (j.html ?? "").length > 20), "the text of the job");
    assert.ok(company && company.length > 1, "a company name");
    assert.match(boardHome(p, board) ?? "", /^https:\/\//);
  });
}

test("each system's posting date is read", async () => {
  const day: Record<MoreProvider, string | null> = {
    workday: "2026-10-29", bamboohr: "2025-11-26", breezy: "2026-09-21", rippling: "2026-09-29", teamtailor: "2026-10-09",
    personio: "2026-10-14", jobvite: "2026-07-01", jazzhr: "2026-10-23", icims: "2026-10-28", oracle: "2026-12-23",
    paylocity: "2026-12-15", adp: "2026-12-30",
    pinpoint: null, // Pinpoint gives none.
  };
  for (const [p, board, routes] of cases) {
    const { jobs } = await READERS[p](board, { get: fake(routes), ...all });
    assert.ok(jobs.some((j) => j.postedAt === day[p]), `${p}: ${[...new Set(jobs.map((j) => j.postedAt))]}`);
  }
});

test("a posting date is a real day, or empty", () => {
  const now = Date.parse("2026-12-22T10:00:00Z");
  const day = (v: unknown) => postedDay(v, now);
  assert.equal(day("2026-12-16T04:49:42-05:00"), "2026-12-16");
  assert.equal(day("2026-12-15 10:26:39 UTC"), "2026-12-15");
  assert.equal(day("Fri, 11 Dec 2026 14:38:42 +0100"), "2026-12-11");
  assert.equal(day("2026-05-29"), "2026-05-29");
  assert.equal(day(1786469891368), "2026-08-11");
  assert.equal(day("2026-12-23"), "2026-12-23", "already tomorrow in Sydney");
  for (const bad of ["2027-03-01", "0001-01-01", "1970-01-01T00:00:00Z", 0, "Posted Today", "Posted 30+ Days Ago", "12/11/2026", "2026-13-45", "", null, undefined, {}])
    assert.equal(day(bad), null, String(bad));
});

test("only wanted titles are opened", async () => {
  let opened = 0;
  const get: Get = async (url) => { if (/\/job\//.test(url)) { opened++; return json("workday-job.json"); } return json("workday-list.json"); };
  const { jobs } = await READERS.workday("salesforce.wd12.External_Career_Site", { get, wanted: (t) => /account executive/i.test(t) });
  assert.ok(jobs.length >= 1 && opened === jobs.length);
});

// Oracle: 200 jobs a page and nothing past 10,000.
const oracle = (total: number, shown = total): Get => async (url) => {
  const [, limit, offset] = decodeURIComponent(url).match(/limit=(\d+),offset=(\d+)/)!.map(Number);
  if (offset >= 10_000) return { items: [{ TotalJobsCount: 0, requisitionList: [] }] };
  return { items: [{ TotalJobsCount: total, requisitionList: Array.from({ length: Math.max(0, Math.min(limit, shown - offset)) }, (_, i) => ({ Id: String(offset + i), Title: "Clerk" })) }] };
};
test("an Oracle board is read to the end, and one it can't show whole never closes jobs", async () => {
  const read = async (get: Get) => { const r = await READERS.oracle("acme.fa.us2.CX_1", { get, wanted: () => true, need: () => "no", name: false }); return [r.listed.length, r.complete]; };
  assert.deepEqual(await read(oracle(450)), [450, true]);
  assert.deepEqual(await read(oracle(0)), [0, true]);
  assert.deepEqual(await read(oracle(450, 447)), [447, true], "Oracle counts a few jobs it never lists");
  assert.deepEqual(await read(oracle(450, 400)), [400, false], "but not this many");
  let asked = 0;
  assert.deepEqual(await read((url) => oracle(asked++ ? 449 : 450)(url)), [449, false], "a job left while it was read");
  assert.deepEqual(await read(oracle(91_454)), [10_000, false]);
  await assert.rejects(read(async () => ({ error: "x" })), /careers site/, "an answer with no list isn't an empty board");
});

test("an Oracle job has its whole text, every place and a link people can open", async () => {
  const [p, board, routes] = cases.find(([q]) => q === "oracle")!;
  const { jobs, company } = await READERS[p](board, { get: fake(routes), ...all, maxNew: 1 });
  assert.equal(company, "Oracle");
  assert.match(jobs[0].applyUrl, /^https:\/\/eeho\.fa\.us2\.oraclecloud\.com\/hcmUI\/CandidateExperience\/en\/sites\/CX_1\/job\/\d+$/);
  assert.equal(jobs[0].places.length, 3);
  assert.deepEqual([...new Set(jobs[0].countries)], ["US"]);
  assert.match(jobs[0].html!, /Responsibilities[\s\S]*Qualifications/);
  assert.equal(jobs[0].employment, "Full time");
});

test("board links for the new boards", () => {
  assert.deepEqual(parseMoreLink(new URL("https://eeho.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/342835")), { provider: "oracle", board: "eeho.fa.us2.CX_1" });
  assert.equal(parseMoreLink(new URL("https://eeho.fa.us2.oraclecloud.com/")), null);
  const cases: [string, string, string][] = [
    ["https://salesforce.wd12.myworkdayjobs.com/en-US/External_Career_Site/job/x", "workday", "salesforce.wd12.External_Career_Site"],
    ["https://acme.bamboohr.com/careers/12", "bamboohr", "acme"], ["https://acme.breezy.hr/p/1", "breezy", "acme"],
    ["https://ats.rippling.com/acme/jobs/1", "rippling", "acme"], ["https://acme.pinpointhq.com/en/postings/1", "pinpoint", "acme"],
    ["https://acme.teamtailor.com/jobs", "teamtailor", "acme"], ["https://acme.jobs.personio.de/job/1", "personio", "acme"],
    ["https://jobs.jobvite.com/acme/job/x", "jobvite", "acme"], ["https://acme.applytojob.com/apply/x", "jazzhr", "acme"],
    ["https://careers-acme.icims.com/jobs/1/x/job", "icims", "careers-acme.icims.com"],
  ];
  for (const [link, provider, board] of cases) assert.deepEqual(parseMoreLink(new URL(link)), { provider, board }, link);
  assert.equal(workdayParts("salesforce.wd12")?.site, undefined);
});

test("JobPosting data: text, places, remote, pay and company", () => {
  const html = `<script type="application/ld+json">{"@context":"http://schema.org","@type":"JobPosting","title":"Account Executive","description":"&lt;p&gt;Sell&lt;/p&gt;",
    "hiringOrganization":{"name":"Acme"},"jobLocation":[{"address":{"addressLocality":"Austin","addressRegion":"TX","addressCountry":"US"}}],"jobLocationType":"TELECOMMUTE",
    "baseSalary":{"currency":"USD","value":{"minValue":90000,"maxValue":120000,"unitText":"YEAR"}}}</script>`;
  const p = jobFromPage(html)!;
  assert.deepEqual([p.title, p.company, p.html, p.places, p.countries, p.remote], ["Account Executive", "Acme", "<p>Sell</p>", ["Austin, TX, US"], ["US"], true]);
  assert.deepEqual(p.salary, { min: 90000, max: 120000, currency: "USD", period: "year" });
  assert.equal(jobFromPage("<html>no data</html>"), null);
});

test("a Paylocity job has its town, pay, hours and both parts of its text", async () => {
  const [p, board, routes] = cases.find(([q]) => q === "paylocity")!;
  const { jobs, listed, complete } = await READERS[p](board, { get: fake(routes), ...all });
  assert.deepEqual([listed.length, complete], [3, true]);
  const j = jobs.find((x) => x.title === "Warehouse Operations Supervisor (2nd Shift)")!;
  assert.deepEqual([j.places, j.countries, j.remote, j.employment], [["Boaz, AL"], ["US"], null, "Full-time"]);
  assert.deepEqual(j.salary, { min: 60_000, max: 68_000, currency: "USD", period: "year" });
  assert.match(j.html!, /<h3>Requirements<\/h3>/);
  assert.match(j.applyUrl, /^https:\/\/recruiting\.paylocity\.com\/Recruiting\/Jobs\/Details\/\d+$/);
  await assert.rejects(READERS.paylocity(board, { get: async () => "<title>Not found</title>", ...all }), /isn't open any more/, "never read as an empty board");
});

test("pay written by hand is kept only when it's clear", () => {
  const pay = (t: string) => { const p = payInText(t); return p && [p.min, p.max, p.period]; };
  assert.deepEqual(pay("$60 - $68K DOE"), [60_000, 68_000, "year"]);
  assert.deepEqual(pay("$18.50 - $22.00 per hour"), [18.5, 22, "hour"]);
  assert.deepEqual(pay("$75,000 annually"), [75_000, 75_000, "year"]);
  assert.deepEqual(pay("Up to $30/hr"), [null, 30, "hour"]);
  assert.deepEqual(pay("Starting at $21 hourly"), [21, null, "hour"]);
  for (const t of ["Competitive", "$20 - $25", "$800 weekly", "$18/hour plus $500 bonus and $50 a month", "$22 - $18 per hour", "$60,000 salary or $30 hourly", ""]) assert.equal(pay(t), null, t);
});

// ADP: 20 jobs a page. Skipping none gives jobs 1 to 19, and skipping 20 starts at job 20.
const adp = (total: number, lost = 0): Get => async (url) => {
  const skip = Number(new URL(url).searchParams.get("$skip"));
  const from = Math.max(1, skip), to = Math.min(total - lost, skip ? skip + 19 : 19);
  return { meta: { totalNumber: total }, jobRequisitions: Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => ({ itemID: `j${from + i}`, requisitionTitle: "Cook" })) };
};
test("an ADP board is read to its very last job, and one that isn't whole never closes jobs", async () => {
  const read = async (get: Get) => { const r = await READERS.adp("b4c13e31-d828-4ef8-b726-bd722e04e3e1.19000101_000001", { get, wanted: () => true, need: () => "no" }); return [r.listed.length, r.complete]; };
  for (const n of [0, 1, 19, 20, 21, 40, 56, 180]) assert.deepEqual(await read(adp(n)), [n, true], `${n} jobs`);
  assert.deepEqual(await read(adp(56, 3)), [53, false]);
  let asked = 0;
  assert.equal((await read((url) => adp(asked++ ? 55 : 56)(url)))[1], false, "a job left while it was read");
  await assert.rejects(read(async () => ({})), /didn't answer with a list/);
});

test("an ADP job has its pay, place, hours and a link people can open", async () => {
  const [p, board, routes] = cases.find(([q]) => q === "adp")!;
  const { jobs, company } = await READERS[p](board, { get: fake(routes), ...all });
  const j = jobs.find((x) => x.title === "Quality Inspector")!;
  assert.deepEqual(j.salary, { min: null, max: 19, currency: "USD", period: "hour" }, "0 means only the top is given, and $19 \"Annually\" is an hour's pay");
  assert.match(j.applyUrl, /recruitment\.html\?cid=b4c13e31-[\w-]+&ccId=19000101_000001&lang=en_US&jobId=\d+$/);
  assert.match(company!, /^MooreCo/);
  assert.equal(adpParts("acme"), null);
});

test("links to Paylocity and ADP boards are read", () => {
  const link = (u: string) => parseMoreLink(new URL(u));
  assert.deepEqual(link("https://recruiting.paylocity.com/recruiting/jobs/All/345AA9C9-d942-41df-956e-f43d5c2464a1/STARVISTA?location=All"), { provider: "paylocity", board: "345aa9c9-d942-41df-956e-f43d5c2464a1" });
  assert.equal(link("https://recruiting.paylocity.com/Recruiting/Jobs/Details/4747343"), null, "a job's page doesn't say which board it's on");
  const adp = "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=9e26f425-d064-4c19-9e7b-cc8236837a7c";
  assert.deepEqual(link(`${adp}&jobId=1`), { provider: "adp", board: "9e26f425-d064-4c19-9e7b-cc8236837a7c.19000101_000001" });
  assert.deepEqual(link(`${adp}&ccId=9200441095595_2`), { provider: "adp", board: "9e26f425-d064-4c19-9e7b-cc8236837a7c.9200441095595_2" });
  assert.equal(link("https://workforcenow.adp.com/theme/index.html"), null);
});

test("a Paylocity board's company is its page's name without the words about the page", () => {
  for (const [title, company] of [
    ["107999 - OnQGlobal Inc", "OnQGlobal Inc"], ["Cequence Jobs", "Cequence"], ["Lakeside University Default", "Lakeside University"], ["Birch Roofing, Inc. (Spanish)", "Birch Roofing, Inc."],
    ["Birch Inc Current Openings", "Birch Inc"], ["Internships at Birch", "Birch"], ["Join the Birch Team", "Birch"], ["Birch Corporate", "Birch"], ["Smith &amp; Sons", "Smith & Sons"],
    ["Team Honda", "Team Honda"], ["Opportunities Unlimited", "Opportunities Unlimited"], ["Camp for All Foundation", "Camp for All Foundation"], ["The Austin Current", "The Austin Current"],
    ["ALL JOBS", null], ["All Job's Default Page", null], ["Join Our Team", null], ["Default - DO NOT USE", null], ["Internships", null], ["Become A Part of our Team", null], ["145857", null], ["", null], [null, null],
  ] as const) assert.equal(paylocityCompany(title), company, String(title));
});
