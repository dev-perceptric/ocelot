// The real sync code on a real database (scripts/test-sync.sh), reading stand-in boards this file serves.
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { execFileSync } from "node:child_process";
import type { AddressInfo } from "node:net";

const REST = new URL(process.env.TEST_REST!);
const sql = (q: string) => execFileSync("psql", [process.env.TEST_DB!, "-qtAX", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const count = (where: string) => Number(sql(`select count(*) from jobs where ${where}`));

type Item = { id: number; title: string; place: string; broken?: boolean; posted?: string };
let items: Item[] = [];
let opened: string[] = [];
let limited = false;
let checks = 0;     // times a system behind a security check was asked
let icims: "gone" | "busy" | "notice" = "gone"; // how iCIMS answers while it's down
let tries = 0;      // times iCIMS was asked
let lists = 0;      // pages of a Workday list asked for
// Whose BambooHR board it is, by its address.
const bamboos: Record<string, string> = { pines: "Pines Inc", oaks: "Oaks", oaksuk: "Oaks", itself: "BambooHR" };
const PNG = Buffer.concat([Buffer.from("89504e470d0a1a0a0000000d49484452000000800000008008060000", "hex"), Buffer.alloc(2000)]);
const job = (id: number, over: Partial<Item> = {}): Item => ({ id, title: `Account Executive ${id}`, place: "Austin, TX", ...over });
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => job(from + i));

const reply = (res: ServerResponse, body: unknown, status = 200) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
const read = async (req: IncomingMessage) => { let b = ""; for await (const c of req) b += c; return b; };

// Newest first, 20 a page, the total on the first page only, and page one again after the end: what Workday does.
async function workday(req: IncomingMessage, res: ServerResponse, path: string) {
  if (req.method === "POST") {
    lists++;
    const { offset } = JSON.parse(await read(req));
    const from = offset >= items.length ? 0 : offset;
    return reply(res, { total: offset === 0 || offset >= items.length ? items.length : 0, jobPostings: items.slice(from, from + 20).map((i) => ({ title: i.title, externalPath: `/job/Austin/AE_${i.id}`, locationsText: i.place })) });
  }
  const id = Number(path.split("_").pop());
  const it = items.find((i) => i.id === id);
  opened.push(String(id));
  if (!it || it.broken) return reply(res, { error: "busy" }, 500);
  reply(res, { jobPostingInfo: { id: `wd-${id}`, title: it.title, location: it.place, startDate: it.posted, jobDescription: `<p>Sell things, job ${id}.</p>`, externalUrl: `https://acme.wd1.myworkdayjobs.com/Jobs/job/Austin/AE_${id}` }, hiringOrganization: { name: "Acme" } });
}
function smart(res: ServerResponse, url: URL) {
  const id = url.pathname.split("/")[3];
  if (id) { opened.push(id); return reply(res, { jobAd: { sections: { jobDescription: { text: `<p>Text of ${id}</p>` } } }, applyUrl: `https://jobs.smartrecruiters.com/acme/${id}` }); }
  const offset = Number(url.searchParams.get("offset") ?? 0);
  reply(res, { offset, limit: 100, totalFound: items.length, content: items.slice(offset, offset + 100).map((i) => ({ id: String(i.id), name: i.title, company: { identifier: "acme", name: "Acme" }, location: { city: "Austin", fullLocation: i.place } })) });
}

function oracle(res: ServerResponse, url: URL) {
  const finder = decodeURIComponent(url.search);
  const id = finder.match(/Id="(\d+)"/)?.[1];
  if (id) { opened.push(id); const it = items.find((i) => String(i.id) === id); return reply(res, { items: it ? [{ Id: id, Title: it.title, PrimaryLocation: it.place, PrimaryLocationCountry: "US", ExternalDescriptionStr: `<p>Job ${id}</p>` }] : [] }); }
  if (!finder.includes("findReqs")) return res.end('<meta property="og:site_name" content="Acme"/>');
  const offset = Number(finder.match(/offset=(\d+)/)![1]);
  reply(res, { items: [{ TotalJobsCount: items.length, requisitionList: items.slice(offset, offset + 200).map((i) => ({ Id: String(i.id), Title: i.title, PostedDate: i.posted, PrimaryLocation: i.place })) }] });
}

// 20 a page, where skipping 20 starts at job 20. Which employer the jobs name, if any.
let employer = "";
function adp(res: ServerResponse, url: URL) {
  const row = (i: Item) => ({ itemID: `a${i.id}`, requisitionTitle: i.title, postDate: `${i.posted}T00:57:00`, requisitionLocations: [{ nameCode: { shortName: ` ${i.place}, US` } }], customFieldGroup: { stringFields: [{ nameCode: { codeValue: "ExternalJobID" }, stringValue: `9${i.id}` }] } });
  const id = url.pathname.match(/job-requisitions\/a(\d+)$/)?.[1];
  if (id) { opened.push(id); const it = items.find((i) => String(i.id) === id)!; return reply(res, { ...row(it), requisitionDescription: `<p>Job ${id}.</p>${employer && `<p>${employer} is an equal opportunity employer.</p>`}` }); }
  const skip = Number(url.searchParams.get("$skip"));
  reply(res, { meta: { totalNumber: items.length }, jobRequisitions: items.slice(Math.max(0, skip - 1), skip + 19).map(row) });
}
function paylocity(res: ServerResponse, path: string) {
  const id = path.match(/\/Details\/(\d+)$/)?.[1];
  if (id) { opened.push(id); return res.end(`<div class="job-preview-details"><div class="job-listing-header">Description</div><div><p>Job ${id}.</p></div><div class="preview-bottom-apply-btn"></div></div>`); }
  res.end(`<script>\n window.pageData = ${JSON.stringify({ ModuleTitle: "107999 - Acme", Jobs: items.map((i) => ({ JobId: i.id, JobTitle: i.title, PublishedDate: `${i.posted}T16:30:02-06:00`, IsRemote: false, JobLocation: { City: "Austin", State: "TX", Country: "USA" } })) })};\n</script>`);
}

let board: Server, rest: Server;
let sync: typeof import("../../src/lib/ats/sync.ts");
let discover: typeof import("../../src/lib/ats/discover.ts");
let logo: typeof import("../../src/lib/ats/logo.ts");
before(async () => {
  board = createServer((req, res) => {
    const url = new URL(req.url!, "http://x");
    if (limited) { res.writeHead(429, { "Retry-After": "60" }); return res.end(); }
    if (/^\/web\/[\w-]+\.icims\.com\//.test(url.pathname)) {
      tries++;
      if (icims === "gone") return void req.socket.destroy();
      if (icims === "busy") { res.writeHead(503); return res.end(); }
      return res.end("<h1>We'll be back soon</h1>");
    }
    // A data center behind Cloudflare's security check, as Workday's wd1, wd3 and wd5 answer.
    if (/^\/web\/\w+\.wd7\./.test(url.pathname)) { checks++; res.writeHead(429, { "cf-mitigated": "challenge", "Content-Type": "text/html" }); return res.end("<title>Security Check</title>"); }
    if (url.pathname.startsWith("/web/acme.wd1.")) return void workday(req, res, url.pathname);
    if (url.pathname.startsWith("/web/acme.fa.us2.")) return oracle(res, url);
    if (url.pathname.startsWith("/web/workforcenow.adp.com/")) return adp(res, url);
    if (url.pathname.startsWith("/web/recruiting.paylocity.com/")) return paylocity(res, url.pathname);
    if (url.pathname.startsWith("/smartrecruiters/")) return smart(res, url);
    const bamboo = /^\/web\/(\w+)\.bamboohr\.com\/careers\/company-info$/.exec(url.pathname)?.[1];
    if (bamboo && bamboos[bamboo]) return reply(res, { result: { name: bamboos[bamboo] } });
    if (url.pathname === "/web/pinewoodtools.com/") { res.writeHead(200, { "Content-Type": "text/html" }); return void res.end('<title>Pinewood Tools</title><a href="https://boards.greenhouse.io/pinewood">Jobs</a>'); }
    if (url.pathname === "/web/pinewoodtools.com/apple-touch-icon.png") { res.writeHead(200, { "Content-Type": "image/png" }); return void res.end(PNG); }
    if (url.pathname.startsWith("/greenhouse/")) return reply(res, { jobs: items.map((i) => ({ id: i.id, title: i.title, absolute_url: `https://boards.greenhouse.io/acme/jobs/${i.id}`, location: { name: i.place }, content: `Job ${i.id}`, first_published: i.posted, company_name: "Acme" })) });
    reply(res, {}, 404);
  }).listen(0);
  // supabase-js asks for /rest/v1/x; PostgREST answers at /x.
  rest = createServer((req, res) => {
    const headers = { ...req.headers, host: REST.host };
    delete headers.authorization;
    req.pipe(request({ host: REST.hostname, port: REST.port, method: req.method, path: req.url!.replace("/rest/v1", ""), headers }, (r) => { res.writeHead(r.statusCode!, r.headers); r.pipe(res); }));
  }).listen(0);
  const at = (s: Server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  process.env.ATS_TEST_URL = at(board);
  process.env.NEXT_PUBLIC_SUPABASE_URL = at(rest);
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "test";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test";
  sync = await import("../../src/lib/ats/sync.ts");
  discover = await import("../../src/lib/ats/discover.ts");
  logo = await import("../../src/lib/ats/logo.ts");
});
after(() => { board.close(); rest.close(); });

type Source = Parameters<typeof sync.syncSource>[0];
let src: Source;
const use = (provider: string, name: string) => {
  sql("delete from job_sources; delete from jobs; delete from orgs where slug = 'acme'");
  sql("insert into orgs (name, slug) values ('Acme', 'acme')");
  sql(`insert into job_sources (org_id, provider, board) select id, '${provider}', '${name}' from orgs where slug = 'acme'`);
  src = again();
};
const again = (): Source => JSON.parse(sql("select row_to_json(s) from job_sources s limit 1"));
const run = async () => { opened = []; const r = await sync.syncSource(src); src = again(); return r; };
beforeEach(() => { items = []; opened = []; limited = false; lists = 0; });

test("a big Workday board comes in whole", async () => {
  use("workday", "acme.wd1.Jobs");
  items = range(1, 105);
  await run();
  assert.equal(count("status = 'published'"), 105);
});

test("a job pushed down the list by newer ones stays open", async () => {
  use("workday", "acme.wd1.Jobs");
  items = range(1, 40);
  await run();
  items = [...range(100, 109), ...items];
  await run();
  assert.equal(count("status = 'closed'"), 0, "nothing left the board, so nothing closes");
  items = items.filter((i) => i.id !== 5);
  await run();
  assert.equal(sql("select external_id from jobs where status = 'closed'"), "wd-5", "only the job that left closes");
});

test("a job page that won't load doesn't close the job", async () => {
  use("workday", "acme.wd1.Jobs");
  items = range(1, 5);
  await run();
  items = items.map((i) => (i.id === 3 ? { ...i, broken: true } : i));
  await run();
  assert.equal(count("status = 'published'"), 5);
});

test("a board with over 1,000 jobs keeps syncing", async () => {
  use("greenhouse", "acme");
  items = range(1, 1300);
  await run();
  assert.equal(count("status = 'published'"), 1300);
  items = [...items.slice(0, 1200), job(5000)];
  await run();
  assert.equal(count("status = 'published'"), 1201);
  assert.equal(count("status = 'closed'"), 100);
});

test("every SmartRecruiters job gets its text and keeps it", async () => {
  use("smartrecruiters", "acme");
  items = range(1, 70);
  await run();
  assert.equal(count("description <> ''"), 70);
  items = [...range(200, 270), ...items];
  await run();
  assert.equal(count("description <> ''"), 141);
});

test("saved jobs aren't opened again, and new ones are", async () => {
  use("workday", "acme.wd1.Jobs");
  items = range(1, 30);
  await run();
  assert.equal(opened.length, 30);
  items = [job(100), ...items];
  await run();
  assert.ok(opened.includes("100"));
  // Each saved job has one day in 14 when it's looked at again.
  assert.ok(opened.length <= 9, `opened ${opened.length} of 31`);
});

test("jobs in places Ocelot doesn't cover are opened once", async () => {
  use("workday", "acme.wd1.Jobs");
  items = [...range(1, 5), ...Array.from({ length: 20 }, (_, i) => job(50 + i, { place: "Nuuk, Greenland" }))];
  await run();
  assert.equal(count("status = 'published'"), 5);
  assert.equal(src.refused.length, 20);
  await run();
  assert.ok(opened.length <= 9, `opened ${opened.length} of 25`);
  items = items.slice(0, 10);
  await run();
  assert.equal(src.refused.length, 5, "forgotten once they leave the board");
});

test("a feed that hasn't changed writes no jobs, and a changed one is read again", async () => {
  use("greenhouse", "acme");
  items = range(1, 50);
  await run();
  sql("update jobs set updated_at = '2020-01-01', source_hash = 'stale'");
  assert.equal((await run()).imported, 50, "still says how many jobs are here");
  assert.equal(count("source_hash = 'stale'"), 50, "stopped at the feed's fingerprint");
  items = [...items, job(51)];
  await run();
  assert.equal(count("source_hash = 'stale'"), 0);
  assert.equal(count("status = 'published'"), 51);
});

test("an unchanged feed still keeps its jobs live", async () => {
  use("greenhouse", "acme");
  items = range(1, 3);
  await run();
  sql("update jobs set expires_at = now() + interval '12 days'");
  await run();
  assert.equal(count("expires_at > now() + interval '29 days'"), 3);
});

test("a job that comes back to the board opens again, one closed by its company doesn't", async () => {
  use("greenhouse", "acme");
  items = range(1, 3);
  await run();
  items = range(1, 1);
  await run();
  assert.equal(count("status = 'closed'"), 2);
  sql("update jobs set closed_by_company = true where external_id = '2'");
  items = range(1, 3);
  const r = await run();
  assert.equal(sql("select string_agg(external_id, ',' order by external_id) from jobs where status = 'published'"), "1,3");
  assert.equal(r.imported, 2);
  assert.equal(count("true"), 3, "no copies");
});

test("the cap holds, and the rest comes in once there's room", async () => {
  use("greenhouse", "acme");
  items = range(1, 30);
  const room = { left: 12 };
  await sync.syncSource(src, { room });
  src = again();
  assert.deepEqual([count("status = 'published'"), room.left], [12, 0]);
  await run();
  assert.equal(count("status = 'published'"), 30);
});

test("being told to slow down changes nothing and keeps the board's place in line", async () => {
  use("greenhouse", "acme");
  items = range(1, 3);
  await run();
  sql("update job_sources set last_synced_at = now() - interval '25 hours'");
  src = again();
  limited = true;
  await assert.rejects(run(), /slow down/);
  assert.equal(again().last_synced_at, src.last_synced_at);
  assert.equal(count("status = 'published'"), 3);
  assert.equal(sql("select count(*) from due_sources()"), "1");
  assert.equal(sql("select count(*) from due_sources(10, now(), '{greenhouse}')"), "0");
});

test("a board that was interrupted lets the others go first, and has its turn again after them", async () => {
  use("workday", "acme.wd1.Big");
  sql("update job_sources set last_synced_at = now() - interval '50 hours'");
  src = again();
  sql("insert into job_sources (org_id, provider, board, last_synced_at) select id, 'workday', 'acme.wd1.Small', now() - interval '30 hours' from orgs where slug = 'acme'");
  const line = () => sql("select string_agg(split_part(board, '.', 3), ' ') from due_sources()");
  assert.equal(line(), "Big Small");
  limited = true;
  await assert.rejects(sync.syncSource(src), /slow down/);
  assert.equal(line(), "Small Big");
  sql("update job_sources set delayed_at = now() - interval '31 hours' where board = 'acme.wd1.Big'");
  assert.equal(line(), "Big Small", "it waited longest again");
  limited = false;
  items = range(1, 3);
  await sync.syncSource(src);
  assert.equal(sql("select count(*) from job_sources where delayed_at is not null"), "0", "a full read ends the delay");
  assert.equal(line(), "Small");
});

test("a listed board that couldn't be checked lets the others go first", async () => {
  sql("delete from job_sources; update board_candidates set checked_at = now()");
  const add = (site: string) => sql(`insert into board_candidates (slug, name, provider, board, found_by) values ('wd-acme.wd1.${site}', 'Acme', 'workday', 'acme.wd1.${site}', 'crawl')`);
  const line = () => sql("select string_agg(split_part(board, '.', 3), ' ') from due_candidates()");
  add("a");
  limited = true;
  assert.equal(await discover.runDiscovery({ left: 100 }), 0);
  add("b");
  assert.equal(line(), "b a", "still in line, behind the one not tried yet");
  sql("delete from board_candidates where slug like 'wd-acme.wd1.%'");
});

test("a data center that answers with a security check is left alone for a week, and its boards keep their place", async () => {
  sql("delete from job_sources; update board_candidates set checked_at = now()");
  sql("insert into board_candidates (slug, name, provider, board, found_by) select 'wd-co' || g || '.wd7.jobs', 'Co ' || g, 'workday', 'co' || g || '.wd7.Jobs', 'crawl' from generate_series(1, 40) g");
  use("workday", "zed.wd7.Jobs");
  const line = (at = "now()") => sql(`select count(*) from due_candidates(1000, ${at}) where board like '%.wd7.%'`);
  assert.equal(line(), "40");
  assert.equal(await discover.runDiscovery({ left: 100 }), 0);
  assert.ok(checks > 0 && checks <= 12, `stopped after a few tries (${checks})`);
  assert.equal(sql("select lane from blocked_lanes"), "workday:wd7");
  assert.equal(sql("select lane || ' ' || waiting from blocked_boards()"), "workday:wd7 40");
  assert.equal(sql("select count(*) from board_candidates where board like '%.wd7.%' and checked_at is not null"), "0", "none counts as looked at");
  assert.equal(line(), "0");
  assert.equal(sql("select count(*) from due_sources()"), "0", "boards already added wait too");
  const before = checks;
  await discover.runDiscovery({ left: 100 });
  assert.equal(checks, before, "not asked again");
  assert.equal(line("now() + interval '8 days'"), "40", "back in line after a week");
  await assert.rejects(sync.syncSource(src), /security check/);
  assert.match(again().last_error, /blocking Ocelot with a security check/);
  sql("delete from blocked_lanes; delete from board_candidates where board like '%.wd7.%'");
});

test("one known board that can't be reached gets one more try; a whole system that's down keeps every board's place", async () => {
  sql("delete from job_sources; update board_candidates set checked_at = now()");
  const add = (from: number, to: number) => sql(`insert into board_candidates (slug, name, provider, board, found_by) select 'xi-' || g, 'Co ' || g, 'icims', 'careers-co' || g || '.icims.com', 'crawl' from generate_series(${from}, ${to}) g`);
  const looked = () => sql("select count(*) from board_candidates where slug like 'xi-%' and checked_at is not null");
  icims = "gone";
  add(1, 1);
  await discover.runDiscovery({ left: 100 });
  assert.equal(looked(), "0", "one more try");
  icims = "notice";
  await discover.runDiscovery({ left: 100 });
  assert.equal(looked(), "1", "then it counts as looked at");
  icims = "busy";
  add(2, 60);
  tries = 0;
  await discover.runDiscovery({ left: 100 });
  assert.ok(tries >= 4 && tries <= 12, `stopped after a few tries (${tries})`);
  assert.equal(looked(), "1", "no other board lost its place");
  use("icims", "careers-acme.icims.com");
  await assert.rejects(sync.syncSource(src), /icims is down/);
  assert.equal(again().last_synced_at, src.last_synced_at, "a board already added is still due");
  sql("delete from board_candidates where slug like 'xi-%'");
});

test("the hourly run syncs every board that's due, once", async () => {
  use("greenhouse", "acme");
  sql("insert into job_sources (org_id, provider, board) select id, 'greenhouse', 'acme' || g from orgs, generate_series(1, 30) g where slug = 'acme'");
  items = range(1, 2);
  assert.equal(await sync.runSources(await sync.roomLeft()), 31);
  assert.equal(count("status = 'published'"), 62);
  assert.equal(await sync.runSources(await sync.roomLeft()), 0);
});

const dates = () => sql("select string_agg(external_id || ' ' || coalesce(posted_at::text, '-') || ' ' || case when closed_at > now() - interval '1 minute' then 'closed' else coalesce(closed_at::text, '-') end, ', ' order by external_id) from jobs");

test("the employer's posting date is saved, and a later date doesn't replace it", async () => {
  use("greenhouse", "acme");
  items = [job(1, { posted: "2026-10-05T09:00:00Z" }), job(2)];
  await run();
  assert.equal(dates(), "1 2026-10-05 -, 2 - -");
  items = [job(1, { posted: "2026-11-20T09:00:00Z" }), job(2)];
  await run();
  assert.equal(dates(), "1 2026-10-05 -, 2 - -");
});

test("jobs saved before dates were kept get theirs, without being written again", async () => {
  use("greenhouse", "acme");
  items = Array.from({ length: 450 }, (_, i) => job(i + 1, { posted: `2026-10-0${1 + (i % 9)}` }));
  await run();
  sql("update jobs set posted_at = null, expires_at = now() + interval '25 days'; update job_sources set feed_hash = 'old'");
  src = again();
  const r = await run();
  assert.deepEqual([count("posted_at is null"), r.updated], [0, 0]);
  assert.equal(count("posted_at = '2026-10-01' and external_id = '1'"), 1);
  assert.equal(count("expires_at < now() + interval '26 days'"), 450, "only the date was written");
});

test("a Workday job's date is saved when its page is opened", async () => {
  use("workday", "acme.wd1.Jobs");
  items = [job(1, { posted: "2026-10-29" })];
  await run();
  assert.equal(dates(), "wd-1 2026-10-29 -");
});

test("a job that leaves its board gets a closing date, and loses it when it comes back", async () => {
  use("greenhouse", "acme");
  items = [job(1, { posted: "2026-10-05" }), job(2, { posted: "2026-10-05" })];
  await run();
  items = items.slice(0, 1);
  await run();
  assert.equal(dates(), "1 2026-10-05 -, 2 2026-10-05 closed");
  items = [...items, job(2, { posted: "2026-12-01" })];
  await run();
  assert.equal(dates(), "1 2026-10-05 -, 2 2026-12-01 -", "posted again, with its new date");
});

test("a job that moved out of Ocelot's countries closes without a closing date", async () => {
  use("greenhouse", "acme");
  items = range(1, 2);
  await run();
  items = [job(1), job(2, { place: "Nuuk, Greenland" })];
  await run();
  assert.equal(count("status = 'closed'"), 1);
  assert.equal(dates(), "1 - -, 2 - -", "the employer is still hiring for it");
});

test("the hourly run finds the tools and signals in a board's jobs, once a day", async () => {
  const { runTerms } = await import("../../src/lib/ats/terms.ts");
  const { TERMS } = await import("../../src/lib/terms.ts");
  use("greenhouse", "acme");
  items = [job(1, { title: "Salesforce Administrator" }), job(2, { title: "Sales Director" })];
  await run();
  sql("insert into private.term_runs (kind, term, words, companies, done_at) values ('tool', 'not_on_the_list', '{x}', 0, now())");
  assert.equal(await runTerms(), TERMS.length, "every term has its turn");
  assert.equal(sql("select string_agg(t.kind || ' ' || t.term || ' ' || t.open_jobs, ', ' order by t.kind, t.term) from private.company_terms t join orgs o on o.id = t.org_id where o.slug = 'acme'"), "signal new_leader 1, tool salesforce 1");
  assert.equal(sql("select count(*) from private.term_runs where term = 'not_on_the_list'"), "0", "a term that left the list is forgotten");
  assert.equal(await runTerms(), 0, "an hour later there's nothing to do");
});

test("a board found on the list is added after a look, and the next sync opens the rest", async () => {
  sql("delete from job_sources; delete from jobs; delete from orgs where slug like 'acme%'; update board_candidates set checked_at = now()");
  sql("insert into board_candidates (slug, name, provider, board, found_by) values ('wd-acme.wd1.jobs', 'Acme', 'workday', 'acme.wd1.Jobs', 'crawl')");
  items = range(1, 105);
  assert.equal(await discover.runDiscovery(await sync.roomLeft()), 1);
  assert.equal(opened.length, 12, "only a look");
  assert.equal(lists, 1, "at the first page of its list");
  assert.equal(count("status = 'published'"), 12);
  opened = [];
  assert.equal(await sync.runSources(await sync.roomLeft()), 1, "due at once");
  // Jobs 1 to 12 were opened in the look. On some days one or two of them have their planned recheck.
  assert.equal(opened.filter((id) => Number(id) > 12).length, 93, "every other job is opened");
  assert.ok(opened.length <= 97, `opened ${opened.length}: the ones already read aren't opened again`);
  assert.equal(count("status = 'published'"), 105);
  assert.equal(sql("select count(*) from due_sources()"), "0");
  sql("delete from board_candidates where slug = 'wd-acme.wd1.jobs'");
});

test("an Oracle board comes in whole, with dates, and a job that leaves it closes", async () => {
  use("oracle", "acme.fa.us2.CX_1");
  items = range(1, 230).map((i) => ({ ...i, posted: "2026-12-01" }));
  await run();
  assert.equal(count("status = 'published' and posted_at = '2026-12-01'"), 230);
  assert.equal(sql("select apply_url from jobs where external_id = '7'"), "https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/7");
  items = items.slice(1);
  sql("update job_sources set last_synced_at = now() - interval '25 hours'");
  src = again();
  const r = await run();
  assert.deepEqual([r.closed, r.added], [1, 0]);
});

const GUID = "9e26f425-d064-4c19-9e7b-cc8236837a7c";
for (const [provider, board, id] of [["paylocity", GUID, "7"], ["adp", `${GUID}.19000101_000001`, "a7"]]) {
  test(`a board on ${provider} comes in whole, with dates, and a job that leaves it closes`, async () => {
    use(provider, board);
    items = range(1, 60).map((i) => ({ ...i, posted: "2026-12-01" }));
    await run();
    assert.equal(count("status = 'published' and posted_at = '2026-12-01'"), 60);
    assert.equal(count(`external_id = '${id}' and apply_url like 'https://%'`), 1);
    items = items.slice(1);
    sql("update job_sources set last_synced_at = now() - interval '25 hours'");
    src = again();
    const r = await run();
    assert.deepEqual([r.closed, r.added], [1, 0]);
  });
}

test("an ADP board is added under the employer its jobs name, and left out when they name none", async () => {
  sql("delete from job_sources; delete from jobs; delete from orgs where slug like 'birch%'; update board_candidates set checked_at = now()");
  items = range(1, 4).map((i) => ({ ...i, posted: "2026-12-01" }));
  const look = async (center: string) => {
    sql(`insert into board_candidates (slug, name, provider, board, found_by) values ('ad-${center}', 'ADP ${GUID}', 'adp', '${GUID}.${center}', 'crawl')`);
    return discover.runDiscovery({ left: 100 });
  };
  assert.equal(await look("1_1"), 0);
  assert.equal(sql("select count(*) from job_sources"), "0");
  assert.equal(sql("select count(*) from board_candidates where provider = 'adp' and checked_at is null"), "0", "it was looked at");
  employer = "Birch Hill Foods";
  assert.equal(await look("1_2"), 1);
  assert.equal(sql("select o.name from job_sources s join orgs o on o.id = s.org_id"), "Birch Hill Foods");
  employer = "";
  sql("delete from board_candidates where provider = 'adp'; delete from job_sources; delete from jobs; delete from orgs where slug like 'birch%'");
});

test("boards filed under BambooHR's own name go to their companies, with their jobs", async () => {
  sql("delete from job_sources; delete from jobs; delete from orgs where slug in ('acme', 'bamboo')");
  sql("insert into orgs (name, slug) values ('BambooHR', 'bamboo')");
  for (const b of ["pines", "oaks", "oaksuk", "itself", "gone"]) {
    const id = sql(`insert into job_sources (org_id, provider, board) select id, 'bamboohr', '${b}' from orgs where slug = 'bamboo' returning id`);
    sql(`insert into jobs (org_id, slug, title, description, status, source, source_id, external_id, apply_method, apply_url, published_at, eligible_countries) select id, 'bb-${b}', 'Ranger', 'x', 'published', 'ats', '${id}', '1', 'external', 'https://x.test', now(), '{US}' from orgs where slug = 'bamboo'`);
  }
  assert.equal(await discover.nameBoards(), 3);
  assert.equal(sql("select string_agg(o.name || ':' || s.board, ' ' order by s.board) from job_sources s join orgs o on o.id = s.org_id"), "BambooHR:gone BambooHR:itself Oaks:oaks Oaks:oaksuk Pines Inc:pines");
  assert.equal(count("source_id is not null and org_id <> (select org_id from job_sources s where s.id = source_id)"), 0, "every job is with its board");
  assert.equal(Number(sql("select count(*) from orgs where name = 'Oaks'")), 1, "two boards of one company share it");
  assert.equal(await discover.nameBoards(), 0);
});

test("a company with a logo and no website gets its website, and keeps its logo", async () => {
  sql("delete from job_sources; delete from jobs; delete from orgs where slug = 'pinewood'");
  sql("insert into orgs (name, slug, logo_url) values ('Pinewood Tools', 'pinewood', 'https://x.test/own.png')");
  sql("insert into job_sources (org_id, provider, board) select id, 'greenhouse', 'pinewood' from orgs where slug = 'pinewood'");
  assert.equal(await logo.runLogos(), 0);
  assert.equal(sql("select website || ' ' || logo_url from orgs where slug = 'pinewood'"), "https://pinewoodtools.com https://x.test/own.png");
});
