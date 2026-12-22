// The jobs API end to end, on a real local Supabase and the real server: the calls, credits, limits and mistakes.
// Needs a second copy of the app with API_ONLY=1 on port 3101, next to the usual one (docs/setup.md, "End-to-end tests").
const { execSync } = require("child_process");
const { readFileSync } = require("fs");
const API = "http://localhost:3101", SITE = "http://localhost:3100";
const sql = (q) => execSync("psql postgres://postgres:postgres@127.0.0.1:54322/postgres -qtA -v ON_ERROR_STOP=1", { input: q }).toString().trim();
let bad = 0;
const ok = (c, what) => { console.log(`${c ? "ok  " : "FAIL"} ${what}`); if (!c) { bad++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const stamp = Date.now();
// An account and a key, made the way the website makes them.
const account = (name) => {
  const id = sql(`insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), '${name}${stamp}@api.test', now()) returning id`);
  sql(`insert into data_invites (email) values ('${name}${stamp}@api.test')`);
  const as = `set request.jwt.claim.sub = '${id}'; set request.jwt.claims = '{"sub":"${id}","role":"authenticated"}'; set role authenticated;`;
  const [acc, key] = sql(`${as} select create_data_account('${name}'); select create_data_key('test');`).split("\n");
  return { user: id, acc, key };
};
const ask = async (key, method, path, body, headers = {}) => {
  const r = await fetch(`${API}/v1/${path}`, { method, headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...headers }, body: typeof body === "string" ? body : body && JSON.stringify(body) });
  const text = await r.text();
  return { status: r.status, h: r.headers, body: text ? JSON.parse(text) : null };
};

(async () => {
  const org = sql(`insert into orgs (name, slug, website) values ('Zebra Works ${stamp}', 'zebra-${stamp}', 'https://zebra.test') returning id`);
  sql(`insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, source_url, published_at, posted_at, eligible_countries, category, workplace, salary_min, salary_max, salary_currency, salary_period)
    select '${org}', 'z-${stamp}-' || g, 'Zebra keeper ' || g, 'Works with salesforce. Call 215-686-4670 or write to jobs@zebra.test.', 'published', 'ats', 'z' || g, 'external', 'https://zebra.test/apply/' || g, 'https://zebra.test/' || g,
      now() - make_interval(mins => g / 10), current_date - 1, '{CA}', 'sales', 'remote', 50000, 60000, 'CAD', 'year' from generate_series(1, 260) g`);
  sql(`insert into jobs (org_id, slug, title, description, status, source, apply_method, apply_url, published_at, eligible_countries) values ('${org}', 'zown-${stamp}', 'Zebra own post', 'x', 'published', 'employer', 'external', 'https://zebra.test', now(), '{CA}')`);
  const ann = account("ann"), bo = account("bo");
  // Bought credits lift Ann to 5 calls a second, so the test doesn't have to wait as much.
  sql(`insert into data_credits (account_id, kind, amount, expires_at) values ('${ann.acc}', 'bought', 5, now() + interval '1 year')`);
  const a = async (...x) => { await sleep(210); return ask(ann.key, ...x); };

  // Who may call.
  ok((await fetch(`${SITE}/v1/lists`)).status === 404, "the website doesn't answer API calls");
  const other = await fetch(`${API}/jobs`);
  ok(other.status === 404 && (await other.json()).error.code === "not_found", "and the API's copy doesn't show the website");
  let r = await ask(null, "GET", "credits");
  ok(r.status === 401 && r.body.error.code === "no_key", "no key: told how to add one");
  r = await ask("hello", "GET", "credits");
  ok(r.status === 401 && /doesn't look like/.test(r.body.error.message), "a wrong kind of key");
  r = await ask("ocelot_live_" + "0".repeat(64), "GET", "credits");
  ok(r.status === 401 && r.body.error.code === "unknown_key", "an unknown key");

  // Free calls.
  r = await a("POST", "jobs/count", { company: org });
  ok(r.status === 200 && r.body.count === 260, "count: every job, without the company's own post");
  ok(r.h.get("x-ratelimit-limit") === "5" && r.h.get("cache-control") === "no-store", "headers say the limit, and nothing is kept on the way");
  r = await a("GET", `companies?q=zebra works ${stamp}`);
  ok(r.body.companies.length === 1 && r.body.companies[0].id === org && r.body.companies[0].open_jobs === 260, "companies by name");
  r = await a("GET", "lists");
  ok(r.body.countries.some((c) => c.id === "CA") && r.body.roles.length > 5, "lists");
  r = await a("GET", "credits");
  ok(r.body.left === 255 && r.body.ending.length === 2 && r.body.days[0].calls >= 4, "credits: what's left, when it ends, use by day");

  // Paging, exactly once each.
  const got = [];
  let next = null, used = 0;
  do {
    r = await a("POST", "jobs/search", { company: org, limit: 100, ...(next ? { next } : {}) });
    if (r.status !== 200) break;
    got.push(...r.body.jobs); used += r.body.credits.used; next = r.body.next;
    // Jobs that arrive between pages must not move the next one.
    if (got.length === 100) sql(`insert into jobs (org_id, slug, title, status, source, external_id, apply_method, apply_url, published_at, eligible_countries) select '${org}', 'znew-${stamp}-' || g, 'Zebra new ' || g, 'published', 'ats', 'n' || g, 'external', 'https://zebra.test/n', now(), '{CA}' from generate_series(1, 5) g`);
  } while (next);
  ok(got.length === 200 && new Set(got.map((j) => j.id)).size === 200 && used === 200, "two pages of 100: no repeats, 200 credits");
  ok(r.status === 402 && r.body.error.code === "not_enough_credits" && /60 new jobs and you have 55 credits\. Ask for 55 or fewer/.test(r.body.error.message), "the third costs more than what's left: nothing sent");
  r = await a("POST", "jobs/search", { company: org, limit: 55, next });
  ok(r.body.jobs.length === 55 && r.body.credits.left === 0 && r.body.next && !r.body.jobs.some((j) => got.some((g) => g.id === j.id)), "the advice in the message works");
  r = await a("POST", "jobs/search", { company: org, limit: 100, first_seen_before: got[0].first_seen_at });
  ok(r.status === 200 && r.body.credits.used === 0, "jobs Ann already has are free, even with no credits left");
  r = await a("POST", "jobs/search", { words: "zebra new", limit: 5 });
  ok(r.status === 402 && /no credits left/.test(r.body.error.message), "new ones aren't");

  const job = got[0];
  ok(job.company.name === `Zebra Works ${stamp}` && job.pay.max === 60000 && job.status === "open" && job.url.startsWith("https://zebra.test/"), "a job has its company, pay and links");
  ok(job.description === "Works with salesforce. Call [phone removed] or write to [email removed].", "with no phone numbers or emails in the text");

  // One job, and jobs that closed.
  r = await a("GET", `jobs/${job.id}`);
  ok(r.status === 200 && r.body.job.id === job.id && r.body.credits.used === 0, "one job by its id");
  r = await a("GET", `jobs/${sql(`select id from jobs where slug = 'zown-${stamp}'`)}`);
  ok(r.status === 404, "a company's own post can't be fetched");
  sql(`update jobs set status = 'closed', closed_at = now() where id = '${job.id}'`);
  await sleep(510);
  r = await ask(bo.key, "POST", "jobs/status", { ids: [job.id] });
  ok(r.body.jobs.length === 0 && r.body.unknown[0] === job.id, "Bo can't look up a job only Ann has");
  ok(r.h.get("x-daily-limit") === "500" && r.h.get("x-daily-remaining") === "499", "free accounts see their calls for the day");
  r = await a("POST", "jobs/status", { ids: [job.id, got[1].id, org] });
  ok(r.body.jobs.find((j) => j.id === job.id).status === "closed" && r.body.jobs.find((j) => j.id === job.id).closed_at && r.body.jobs.find((j) => j.id === got[1].id).status === "open" && r.body.unknown.length === 1, "status: closed with its date, and open");
  sql(`insert into data_hidden_orgs (org_id, note) values ('${org}', 'asked')`);
  r = await a("POST", "jobs/status", { ids: [got[1].id] });
  ok(r.body.jobs[0].status === "removed", "removed, once the company asks to be left out");
  sql(`delete from data_hidden_orgs where org_id = '${org}'`);

  // Mistakes.
  for (const [what, method, path, body, status, code] of [
    ["a misspelled filter", "POST", "jobs/search", { country: "CA" }, 400, "bad_request"], ["broken JSON", "POST", "jobs/search", "{oops", 400, "bad_request"],
    ["a wrong method", "GET", "jobs/search", undefined, 405, "wrong_method"], ["a call that isn't there", "GET", "nothing", undefined, 404, "not_found"],
    ["a wrong id", "GET", "jobs/12", undefined, 400, "bad_request"], ["too much text", "POST", "jobs/count", "x".repeat(100_001), 413, "too_big"], ["a short name", "GET", "companies?q=a", undefined, 400, "bad_request"],
  ]) { r = await a(method, path, body); ok(r.status === status && r.body.error.code === code && r.body.error.message.length > 20, `${what}: ${r.status} ${r.body.error?.code}`); }
  await sleep(210);
  ok((await fetch(`${API}/v1/jobs/${job.id}`, { method: "HEAD", headers: { Authorization: `Bearer ${ann.key}` } })).status === 405, "HEAD never takes a job");
  r = await a("POST", "jobs/count", { words: `x' or 1=1; -- %_ "` });
  ok(r.status === 200, "odd characters are only text");

  // The guide's examples, word for word.
  const guide = readFileSync(`${__dirname}/../../src/app/data/account/start/page.tsx`, "utf8");
  const values = Object.fromEntries([...guide.matchAll(/^ {2}\["(\w+)", (?:'(.+?)'|"(.+?)"), "/gm)].map((m) => [m[1], JSON.parse((m[2] ?? m[3]).replace("0019c568-...", org))]));
  for (const [name, v] of Object.entries(values)) { r = await a("POST", "jobs/count", { [name]: v }); ok(r.status === 200, `the guide's ${name} works${r.status === 200 ? "" : `: ${r.body.error.message}`}`); }
  ok(Object.keys(values).length === 17, "all 17 filters are in the guide");
  for (const m of guide.matchAll(/call\("(jobs\/(?:count|search))", '(.+?)'\)/g)) { r = await a("POST", m[1], JSON.parse(m[2])); ok([200, 402].includes(r.status), `the guide's ${m[1]} example works`); }

  // Limits.
  await sleep(1000);
  const burst = await Promise.all(Array.from({ length: 6 }, () => ask(bo.key, "GET", "lists")));
  ok(burst.filter((x) => x.status === 200).length === 2 && burst.filter((x) => x.status === 429 && x.body.error.code === "too_fast" && x.h.get("retry-after")).length === 4, "free: 2 calls a second, then a wait");
  sql(`update data_usage set calls = 500 where account_id = '${bo.acc}'`);
  await sleep(1000);
  r = await ask(bo.key, "GET", "lists");
  ok(r.status === 429 && r.body.error.code === "daily_limit" && Number(r.h.get("retry-after")) > 0, "free: 500 calls a day");
  sql(`update app_settings set data_texts = false`);
  r = await a("GET", `jobs/${got[1].id}`);
  ok(r.body.job.description === null && r.body.job.title, "job text can be left out for everyone");
  sql(`update app_settings set data_texts = true`);
  sql(`update data_accounts set suspended_at = now() where id = '${ann.acc}'`);
  r = await a("GET", "credits");
  ok(r.status === 403 && r.body.error.code === "suspended", "a suspended account is told");
  sql(`update data_accounts set suspended_at = null where id = '${ann.acc}'; update data_keys set revoked_at = now() where account_id = '${ann.acc}'`);
  r = await a("GET", "credits");
  ok(r.status === 401 && r.body.error.code === "unknown_key", "a key that's switched off stops at once");
  sql(`delete from auth.users where id in ('${ann.user}', '${bo.user}'); delete from orgs where id = '${org}'; delete from data_invites where email like '%${stamp}@api.test'`);
  console.log(bad ? `${bad} failed` : "All API checks passed.");
})().catch((e) => { console.error(e); process.exit(1); });
