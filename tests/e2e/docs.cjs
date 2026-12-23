// The docs end to end (docs/m16-jobs-api.md, part 6): every example in curl, JavaScript and Python and every script in the
// guides runs against the real API, every answer is checked against the OpenAPI file, and the pages are opened in a browser.
// Needs the same setup as api.cjs, plus curl and Python with requests.
const { execFile, execSync } = require("child_process");
const { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } = require("fs");
const { tmpdir } = require("os");
const { join } = require("path");
const API = "http://localhost:3101/v1", SITE = "http://localhost:3100", ROOT = join(__dirname, "../..");
const sql = (q) => execSync("psql postgres://postgres:postgres@127.0.0.1:54322/postgres -qtA -v ON_ERROR_STOP=1", { input: q }).toString().trim();
let bad = 0;
const ok = (c, what, more = "") => { console.log(`${c ? "ok  " : "FAIL"} ${what}${c ? "" : ` ${more}`}`); if (!c) { bad++; process.exitCode = 1; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = Date.now(), folder = mkdtempSync(join(tmpdir(), "docs-"));

// An account whose bought credits lift it to 5 calls a second.
const account = (name) => {
  const id = sql(`insert into auth.users (id, email, email_confirmed_at) values (gen_random_uuid(), '${name}${stamp}@docs.test', now()) returning id`);
  sql(`insert into data_invites (email) values ('${name}${stamp}@docs.test')`);
  const as = `set request.jwt.claim.sub = '${id}'; set request.jwt.claims = '{"sub":"${id}","role":"authenticated"}'; set role authenticated;`;
  const [acc, key] = sql(`${as} select create_data_account('${name}', data_terms_version()); select create_data_key('test');`).split("\n");
  sql(`insert into data_credits (account_id, kind, amount, expires_at) values ('${acc}', 'bought', 5000, now() + interval '1 year')`);
  return { acc, key };
};
// Runs a file or a command the way a reader would, with the key in the environment. Only the address is changed.
const local = (code) => code.replaceAll("https://api.joinocelot.com/v1", API);
const run = (key, cmd, args) => new Promise((done) => execFile(cmd, args, { cwd: folder, env: { ...process.env, OCELOT_API_KEY: key, NO_PROXY: "*", no_proxy: "*" }, timeout: 60_000, maxBuffer: 1e8 }, (e, out, err) => done({ ok: !e, out: String(out), err: String(err) })));
const runCode = (key, lang, code, name) => {
  const file = join(folder, `${name}.${{ bash: "sh", js: "mjs", python: "py" }[lang]}`);
  writeFileSync(file, local(code));
  return run(key, { bash: "bash", js: "node", python: "python3" }[lang], [file]);
};

(async () => {
  const { CALLS } = await import(`${ROOT}/src/lib/apiDocs/spec.ts`), { samples } = await import(`${ROOT}/src/lib/apiDocs/samples.ts`);
  const { PAGES, pathOf, textPathOf } = await import(`${ROOT}/src/lib/apiDocs/pages.ts`), { readPage, script, callFor, searchList } = await import(`${ROOT}/src/lib/apiDocs/content.ts`);

  // One company with 8 sales jobs in Canada that name Salesforce, two of them first seen just now, and one closed job.
  const name = `Example Co. ${stamp}`;
  const org = sql(`insert into orgs (name, slug, website) values ('${name}', 'docs-${stamp}', 'https://www.example.com/') returning id`);
  const job = (g, extra, seen = "now() - interval '10 days'") => sql(`insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, source_url, published_at, posted_at, closed_at, eligible_countries, category, workplace)
    values ('${org}', 'docs-${stamp}-${g}', 'Account executive ${g}', '${extra}', '${g === "gone" ? "closed" : "published"}', 'ats', 'd${g}', 'external', 'https://example.com/a', 'https://example.com/${g}', ${seen}, current_date - 1, ${g === "gone" ? "now()" : "null"}, '{CA}', 'sales', 'remote') returning id`);
  const jobs = [1, 2, 3, 4, 5, 6].map((g) => job(g, "You will manage our Salesforce. Ask about our SOC 2 audit."));
  jobs.push(job(7, "You will manage our HubSpot next to Salesforce.", "now() - interval '1 hour'"));
  const gone = job("gone", "Salesforce");
  for (const [kind, term, words] of [["tool", "salesforce", "Salesforce"], ["tool", "hubspot", "HubSpot"], ["topic", "soc_2", "SOC 2"]]) sql(`select refresh_company_term('${kind}', '${term}', '{${words}}')`);
  const { key } = account("reader"), other = account("scripts"), third = account("twin");

  // ---------- Every example, in every language ----------
  const idFor = (c) => ({ id: c.path.startsWith("/jobs") ? jobs[0] : org });
  const spec = await (await fetch(`${SITE}/docs/api/openapi.json`)).json();
  const examples = [];
  for (const page of PAGES) for (const b of readPage(page)) if (b.kind === "part" && b.name === "sample") {
    const [, id, send] = /^([\w/{}]*?)\s*(\{".*\})?$/.exec(b.arg);
    const call = callFor(page, id), body = send ? JSON.parse(send) : call.send;
    examples.push({ page: page.slug || "overview", call, body });
  }
  ok(examples.length >= 15, `the docs have ${examples.length} examples`);
  // The next value of a real page, for the example that sends one.
  const first = await (await fetch(`${API}/jobs/search`, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: JSON.stringify({ words: "salesforce", countries: ["CA"], limit: 1 }) })).json();
  ok(Boolean(first.next), "a page with more to come has a next value");
  // Three at a time keeps it under the 5 calls a second of one account, with a try again for the rest.
  const work = examples.flatMap((x, n) => samples(x.call, x.body, idFor(x.call)).map((s) => ({ ...x, ...s, n })));
  let at = 0;
  const failed = [];
  await Promise.all([key, other.key, third.key].map(async (k) => {
    while (at < work.length) {
      const w = work[at++];
      const code = w.code.replaceAll("NEXT_VALUE", first.next).replaceAll("COMPANY_ID", org).replaceAll("?q=example", `?q=${encodeURIComponent(name)}`);
      const r = await runCode(k, w.lang, code, `x${w.n}`);
      const fine = r.ok && r.out.trim() && !/"error"/.test(r.out) && !/undefined/.test(r.out);
      if (!fine) failed.push(`${w.page} ${w.label}: ${(r.err || r.out).trim().slice(0, 200)}`);
      await sleep(250);
    }
  }));
  ok(!failed.length, `all ${work.length} examples run in curl, JavaScript and Python`, failed.join("\n"));

  // ---------- Answers against the OpenAPI file ----------
  const problems = [];
  const check = (v, s, where) => {
    if (s.$ref) s = { ...s.$ref.split("/").slice(1).reduce((x, k) => x[k], spec) };
    const types = [s.type].flat();
    const is = v === null ? "null" : Array.isArray(v) ? "array" : typeof v === "number" && Number.isInteger(v) ? "integer" : typeof v;
    if (!types.includes(is) && !(is === "integer" && types.includes("number"))) return problems.push(`${where} is ${is}, the file says ${types}`);
    if (s.enum && !s.enum.includes(v)) problems.push(`${where}: ${v} isn't in the file`);
    if (is === "array") v.forEach((x, i) => check(x, s.items, `${where}[${i}]`));
    if (is === "object") {
      for (const k of s.required ?? []) if (!(k in v)) problems.push(`${where}.${k} is missing`);
      for (const k of Object.keys(v)) if (s.properties[k]) check(v[k], s.properties[k], `${where}.${k}`); else problems.push(`${where}.${k} isn't in the file`);
    }
  };
  for (const c of CALLS) {
    const path = c.path.replace("{id}", c.path.startsWith("/jobs") ? jobs[0] : org) + (c.asks ? `?q=${encodeURIComponent(name)}` : "");
    const body = c.id === "checkJobs" ? { ids: [...jobs, "00000000-0000-4000-8000-000000000000"] } : c.send;
    const r = await fetch(`${API}${path}`, { method: c.method, headers: { Authorization: `Bearer ${key}` }, body: body && JSON.stringify(body) });
    const answer = await r.json(), said = spec.paths[c.path][c.method.toLowerCase()].responses[r.status];
    if (r.status !== 200) problems.push(`${c.id}: ${r.status} ${answer.error?.message}`);
    check(answer, said.content["application/json"].schema, c.id);
    for (const h of Object.keys(said.headers)) if (h.startsWith("X-RateLimit") && !r.headers.get(h)) problems.push(`${c.id}: no ${h}`);
    await sleep(260);
  }
  ok(!problems.length, "every answer is what the OpenAPI file says", problems.slice(0, 8).join("\n"));

  // ---------- What the pages say ----------
  const ask = async (path, body, k = key) => { await sleep(230); const r = await fetch(`${API}/${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${k}` }, body: body && JSON.stringify(body) }); return { status: r.status, h: r.headers, body: await r.json() }; };
  const count = async (words) => (await ask("jobs/count", { company: org, words })).body.count;
  ok(await count("salesforce hubspot") === 1 && await count("salesforce or hubspot") === 7, "two words mean both, and or means either");
  ok(await count('"manage our"') === 7 && await count('"our manage"') === 0, "words in quotes have to be next to each other");
  ok(await count("salesforce -hubspot") === 6, "a word after a dash is left out");
  ok(await count("SALESFORCE") === 7 && await count("audits") === 0, "capitals don't matter, and word endings do");
  let r = await ask("jobs/count", { country: "CA" });
  ok(r.body.error.docs === "https://joinocelot.com/docs/api/errors#bad_request" && /Did you mean countries/.test(r.body.error.message), "an error links to its place in the docs");
  r = await ask(`jobs/${gone}`);
  ok(r.status === 200 && r.body.job.status === "closed", "one job works for a closed one");
  sql(`update jobs set status = 'closed', closed_at = now() where id = '${jobs[6]}'`);
  sql(`select refresh_company_term('tool', 'hubspot', '{HubSpot}')`);
  r = await ask("companies/count", { tools: ["HubSpot"], words: String(stamp) });
  ok(r.body.count === 0, "a search for a tool only looks at open jobs");
  r = await ask("companies/search", { tools: ["salesforce"], without_tools: ["HubSpot"], words: String(stamp) });
  ok(r.body.companies.length === 0, "leaving out a tool looks at closed ones too");
  r = await ask("companies/search", { tools: ["Salesforce"], words: String(stamp), areas: ["sales"] });
  const tool = r.body.companies.find((c) => c.id === org)?.tools.find((t) => t.id === "hubspot");
  ok(tool?.open_jobs === 0 && Boolean(tool.last_seen_at), "a tool from a closed post stays, with 0 open jobs", JSON.stringify(r.body).slice(0, 300));
  const idle = sql(`insert into orgs (name, slug) values ('Idle ${stamp}', 'idle-${stamp}') returning id`);
  ok((await ask(`companies/${idle}`)).status === 404, "a company we never had a job from isn't there");
  sql(`insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, source_url, published_at, closed_at, eligible_countries) values ('${idle}', 'idle-${stamp}', 'Seller', 'x', 'closed', 'ats', 'i1', 'external', 'https://i.test', 'https://i.test/1', now() - interval '9 days', now(), '{CA}')`);
  r = await ask(`companies/${idle}`);
  ok(r.status === 200 && r.body.company.open_jobs === 0, "one company works for one with no open jobs", JSON.stringify(r.body));
  sql(`update jobs set status = 'published', closed_at = null where id = '${jobs[6]}'; select refresh_company_term('tool', 'hubspot', '{HubSpot}')`);

  // ---------- The scripts in the guides ----------
  sql(`delete from data_taken where account_id in ('${other.acc}', '${third.acc}'); delete from data_taken_companies where account_id in ('${other.acc}', '${third.acc}')`);
  const scripts = readdirSync(join(ROOT, "content/api-docs/scripts")).map((f) => f.split(".")[0]);
  const shown = PAGES.flatMap((p) => readPage(p)).filter((b) => b.kind === "part" && b.name === "script").map((b) => b.arg);
  ok(scripts.every((s) => shown.includes(s)) && shown.every((s) => scripts.includes(s)), "every script is in a guide");
  const both = async (which) => Promise.all([[other.key, 0], [third.key, 1]].map(async ([k, i]) => {
    const s = script(which)[i], dir = mkdtempSync(join(folder, `${which}-`));
    const code = local(s.code).replaceAll('{ name: "Example Co.", website: "example.com" }', `{ name: "${name}", website: "example.com" }`).replaceAll('{"name": "Example Co.", "website": "example.com"}', `{"name": "${name}", "website": "example.com"}`);
    const file = join(dir, `${which}.${s.lang === "js" ? "mjs" : "py"}`);
    writeFileSync(file, code);
    const go = () => new Promise((done) => execFile(s.lang === "js" ? "node" : "python3", [file], { cwd: dir, env: { ...process.env, OCELOT_API_KEY: k, NO_PROXY: "*", no_proxy: "*" }, timeout: 60_000 }, (e, out, err) => done({ ok: !e, out: String(out), err: String(err) })));
    return { go, dir, label: s.label };
  }));
  for (const x of await both("job-board")) {
    const a = await x.go();
    const saved = JSON.parse(readFileSync(join(x.dir, "jobs.json"), "utf8"));
    ok(a.ok && saved.jobs[jobs[0]]?.status === "open" && Object.keys(saved.jobs).length >= 7, `${x.label}: the job board's first run saves every job`, a.err);
    sql(`update jobs set status = 'closed', closed_at = now() where id = '${jobs[1]}'`);
    const fresh = job(`new-${x.label.toLowerCase()}`, "Salesforce", "now()"), before = sql(`select sum(used) from data_credits where account_id in ('${other.acc}', '${third.acc}')`);
    const b = await x.go(), then = JSON.parse(readFileSync(join(x.dir, "jobs.json"), "utf8"));
    ok(b.ok && then.jobs[fresh]?.status === "open" && then.jobs[jobs[1]].status === "closed", `${x.label}: the second run brings the new one and marks the closed one`, b.err);
    ok(Number(sql(`select sum(used) from data_credits where account_id in ('${other.acc}', '${third.acc}')`)) - Number(before) === 1, `${x.label}: and it costs 1 credit`);
    sql(`update jobs set status = 'published', closed_at = null where id = '${jobs[1]}'`);
  }
  for (const x of await both("find-companies")) {
    const a = await x.go(), file = join(x.dir, "companies.csv"), csv = existsSync(file) ? readFileSync(file, "utf8") : "";
    ok(a.ok && csv.includes(name) && /You will manage our .*Salesforce\./.test(csv), `${x.label}: the list of companies has the sentence`, a.err || csv.slice(0, 300));
  }
  for (const x of await both("watch-companies")) {
    const a = await x.go(), b = await x.go();
    ok(a.ok && a.out.includes(`${name} started naming HubSpot: https://example.com/7`) && !a.out.includes(`${name} started naming Salesforce`), `${x.label}: it tells you about the new tool only`, a.err || a.out);
    ok(b.ok && !b.out.includes(name), `${x.label}: and only once`, b.err || b.out);
  }
  for (const x of await both("look-up-companies")) {
    const a = await x.go();
    ok(a.ok && a.out.includes(`${name}: Salesforce, HubSpot`) && /Another Company: no match\. Ocelot found \d+/.test(a.out), `${x.label}: it finds the company by its website`, a.err || a.out);
  }

  // ---------- The pages ----------
  const lost = [], seen = {};
  await Promise.all(PAGES.map(async (p) => {
    const [page, text] = await Promise.all([fetch(SITE + pathOf(p.slug)), fetch(SITE + textPathOf(p.slug))]);
    if (page.status !== 200) lost.push(`${p.slug} ${page.status}`);
    if (text.status !== 200 || !(await text.text()).startsWith(`# ${p.title}\n`)) lost.push(`${p.slug} as text ${text.status}`);
    const html = await page.text();
    for (const m of html.matchAll(/ id="([^"]+)"/g)) (seen[pathOf(p.slug)] ??= new Set()).add(m[1]);
  }));
  ok(!lost.length, `all ${PAGES.length} pages open, as a page and as text`, lost.join(", "));
  const nowhere = searchList().filter((f) => { const [p, h] = f.u.split("#"); return h && !seen[p]?.has(h); });
  ok(!nowhere.length, "every search result has its place on the page", nowhere.map((f) => f.u).join(", "));
  r = await fetch(`${SITE}/docs/api/llms.txt`);
  ok(r.status === 200 && (await r.text()).length > 50_000, "the docs in one file");
  for (const [from, to] of [["/docs", "/docs/api"], ["/data/account/start", "/docs/api/quickstart"]]) { r = await fetch(SITE + from, { redirect: "manual" }); ok(r.headers.get("location")?.endsWith(to), `${from} leads to ${to}`); }
  ok((await fetch(`${SITE}/docs/api/nothing-here`)).status === 404 && (await fetch(`${SITE}/docs/api/nothing-here.md`)).status === 404, "a page that isn't there says so");

  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const wide = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await wide.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${SITE}/docs/api/search-jobs`);
  const box = page.getByRole("tablist").first();
  await box.getByRole("tab", { name: "Python" }).click();
  ok(await page.getByRole("tabpanel").first().innerText().then((t) => t.includes("import requests")), "the Python tab shows Python");
  await page.getByRole("button", { name: "Copy: Example" }).first().click();
  ok((await page.evaluate(() => navigator.clipboard.readText())).startsWith("import os\nimport requests"), "copying gives the code");
  await page.keyboard.press("Tab");
  await page.goto(`${SITE}/docs/api/count-jobs`);
  await page.waitForFunction(() => document.querySelector("[role=tab][aria-selected=true]")?.textContent === "Python");
  ok(true, "the language is remembered on the next page");
  await box.getByRole("tab", { name: "Python" }).focus(); await page.keyboard.press("ArrowLeft");
  ok(await page.evaluate(() => document.activeElement.textContent) === "JavaScript", "arrow keys move between the tabs");
  const find = page.getByRole("combobox", { name: "Search the docs" });
  await find.fill("min pay"); await page.getByRole("option").first().waitFor();
  await page.keyboard.press("Enter"); await page.waitForURL("**/docs/api/search-jobs#min_pay");
  ok(true, "search leads to the filter");
  await find.fill("zzzz"); ok(await page.getByText('Nothing here has "zzzz". A shorter word may help.').last().isVisible(), "search says when there's nothing");
  await page.keyboard.press("Escape");
  await page.goto(`${SITE}/docs/api/tools-and-topics`);
  await page.getByLabel("Find in tools").fill("power"); ok(await page.getByText("power_bi").isVisible() && !(await page.getByText("salesforce", { exact: true }).isVisible()), "the list of tools can be searched");
  const phone = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage(), wideOnes = [];
  for (const p of PAGES) { await phone.goto(SITE + pathOf(p.slug)); const over = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) wideOnes.push(`${p.slug} ${over}`); }
  ok(!wideOnes.length, "no page scrolls sideways on a phone", wideOnes.join(", "));
  await phone.goto(`${SITE}/docs/api`); await phone.getByRole("button", { name: "Docs menu" }).click(); await phone.getByRole("navigation", { name: "Docs" }).getByRole("link", { name: "Errors" }).click(); await phone.waitForURL("**/docs/api/errors");
  ok(!(await phone.getByRole("navigation", { name: "Docs" }).isVisible()), "the menu closes after a choice on a phone");
  ok(!errors.length, "no errors in the browser", errors.join("\n"));
  await browser.close();
  console.log(bad ? `${bad} failed` : "The docs are fine."); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("CRASH", e); process.exit(1); });
