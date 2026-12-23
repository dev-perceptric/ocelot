// End-to-end on a real local Supabase: taking one job and one person's name out of the website and the API. Rae is an
// admin, and an API customer has copies. Run the same way as tests/e2e/packs.cjs. Pass a folder to keep screenshots.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const APP = "http://localhost:3100", API = "http://localhost:3101", MAIL = "http://127.0.0.1:54324";
const shots = process.argv[2];
const sql = (q) => execSync("psql postgres://postgres:postgres@127.0.0.1:54322/postgres -qtA -v ON_ERROR_STOP=1", { input: q }).toString().trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (cond, what) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) process.exitCode = 1; };

async function code(email, after) {
  for (let i = 0; i < 30; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + email)}`)).json();
    const m = (list.messages ?? []).find((x) => new Date(x.Created) > after);
    if (m) {
      const full = await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json();
      const c = (full.Text || full.HTML).match(/\b(\d{6})\b/);
      if (c) return c[1];
    }
    await sleep(500);
  }
  throw new Error("no code email for " + email);
}

(async () => {
  const stamp = Date.now(), rae = `rae${stamp}@admin.test`, cus = `cus${stamp}@data.test`;
  const org = sql(`insert into orgs (name, slug) values ('Name Works ${stamp}', 'name-${stamp}') returning id`);
  sql(`insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, published_at, eligible_countries) values
    ('${org}', 'one-${stamp}', 'Welder', 'You report to Zelda Quorn. Zelda Quorn leads the shop.', 'published', 'ats', '1', 'external', 'https://n.test/1', now(), '{CA}'),
    ('${org}', 'zelda-quorn-helper-${stamp}', 'Helper to Zelda Quorn', 'Plain text.', 'published', 'ats', '2', 'external', 'https://n.test/2', now(), '{CA}'),
    ('${org}', 'three-${stamp}', 'Painter', 'No names here.', 'published', 'ats', '3', 'external', 'https://n.test/3', now(), '{CA}')`);
  const uid = sql(`insert into auth.users (id, email, email_confirmed_at, aud, role) values (gen_random_uuid(), '${cus}', now(), 'authenticated', 'authenticated') returning id`);
  const key = sql(`insert into data_invites (email) values ('${cus}'); set request.jwt.claim.sub = '${uid}'; set request.jwt.claims = '{"sub":"${uid}","role":"authenticated"}'; set role authenticated; select create_data_account('Copy Co', data_terms_version()); select create_data_key('test')`).split("\n").at(-1);
  const call = async (path, body) => { await sleep(550); const r = await fetch(`${API}/v1/${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${key}` }, body: body && JSON.stringify(body) }); return r.json(); };
  const had = (await call("jobs/search", { company: org })).jobs;
  ok(had.length === 3 && JSON.stringify(had).includes("Zelda Quorn"), "a customer has copies with the name in them");

  const browser = await chromium.launch();
  const a = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: shots ? 2 : 1 })).newPage();
  a.on("pageerror", (e) => ok(false, `page error: ${e.message}`));
  const snap = async (name) => { if (shots) await a.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); };
  const box = a.locator("dialog[open]");
  const fill = async (text, press) => { await box.locator("input, textarea").fill(text); await box.getByRole("button", { name: press, exact: true }).click(); };
  try {
    await a.goto(`${APP}/login?method=code`);
    const at = new Date(Date.now() - 1000);
    await a.fill("#email", rae); await a.click("button[type=submit]"); await a.waitForSelector("#code");
    await a.fill("#code", await code(rae, at)); await a.click("button[type=submit]");
    await a.waitForURL((u) => !u.pathname.startsWith("/login"));
    ok((await a.goto(`${APP}/admin/removals`)).status() === 404, "only admins can open the page");
    sql(`insert into platform_admins select id from auth.users where email = '${rae}'`);

    // A name.
    await a.goto(`${APP}/admin/removals?q=Zelda+Quorn`);
    const row = a.getByRole("row", { name: new RegExp(`Name Works ${stamp}`) }).first();
    ok(/ 2 /.test((await row.innerText()).replace(/\s+/g, " ")), "a search finds the company and how many posts say the name");
    await snap("removals-search");
    await row.getByRole("button", { name: "Take a name out" }).click();
    ok((await box.locator("input, textarea").inputValue()) === "Zelda Quorn", "the name is filled in from the search");
    await box.getByRole("button", { name: "Next" }).click();
    await box.getByText("Take out Zelda Quorn").waitFor();
    await fill("They wrote to us", "Take name out");
    await a.getByText("Taken out of 2 posts. The web address of 1 post still has it, so take that job out too. We've emailed 1 API customer to update their copy.").waitFor();
    ok(true, "the admin reads what changed and what's left to do");
    await a.goto(`${APP}/jobs/one-${stamp}`);
    const text = await a.locator("main").innerText();
    ok(text.includes("You report to [name removed]") && !text.includes("Quorn"), "the job page doesn't show the name any more");
    const now = await call("jobs/search", { company: org });
    ok(now.credits.used === 0 && !JSON.stringify(now.jobs.map((j) => [j.title, j.description])).includes("Quorn"), "neither does the API, and getting the jobs again is free");
    const mail = JSON.parse(sql(`select payload from jobs_queue where payload->>'to' = '${cus}' and payload->>'kind' = 'api_update_copies'`));
    const named = had.filter((j) => JSON.stringify([j.title, j.description]).includes("Quorn")).map((j) => j.id);
    ok(named.length === 2 && named.every((id) => mail.text.includes(id)) && !/quorn/i.test(mail.text + mail.html + mail.subject), "the customer gets the ids of those jobs, without the name");
    sql(`update jobs set description = 'Back again: Zelda Quorn.' where slug = 'one-${stamp}'`);
    ok(sql(`select description from jobs where slug = 'one-${stamp}'`) === "Back again: [name removed].", "it stays out when the board is read again");

    // A job.
    await a.goto(`${APP}/admin/removals?q=${encodeURIComponent(`https://joinocelot.com/jobs/zelda-quorn-helper-${stamp}`)}`);
    await a.getByRole("button", { name: "Take this job out" }).click();
    await fill("They wrote to us", "Take job out");
    await a.getByText("Taken out", { exact: true }).waitFor();
    ok((await fetch(`${APP}/jobs/zelda-quorn-helper-${stamp}`)).status === 404, "the job's page is gone");
    const two = had.find((j) => j.title.startsWith("Helper")).id;
    ok((await call("jobs/status", { ids: [two] })).jobs[0].status === "removed", "and the API tells customers to delete it");
    await a.goto(`${APP}/admin/removals`);
    ok(await a.getByRole("table", { name: "Jobs taken out" }).getByText(`Name Works ${stamp}`).isVisible() && await a.getByRole("table", { name: "Names taken out" }).getByText(`Name Works ${stamp}`).isVisible(), "both are listed");
    await snap("removals");
    await a.setViewportSize({ width: 390, height: 844 }); await snap("removals-phone");
    ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the page fits a phone");
    await a.setViewportSize({ width: 1280, height: 900 });

    // Undoing both.
    await a.getByRole("table", { name: "Jobs taken out" }).getByRole("row", { name: new RegExp(`Name Works ${stamp}`) }).getByRole("button", { name: "Put back" }).click();
    await box.getByRole("button", { name: "Put back" }).click();
    await a.getByText("It opens again the next time").first().waitFor();
    await a.getByRole("table", { name: "Names taken out" }).getByRole("row", { name: new RegExp(`Name Works ${stamp}`) }).getByRole("button", { name: "Put back" }).click();
    await box.getByRole("button", { name: "Put back" }).click();
    await a.getByText("It shows again once").first().waitFor();
    ok(sql(`select (select count(*) from removed_jobs r join jobs j on j.id = r.job_id where j.org_id = '${org}') || '|' || (select count(*) from hidden_names where org_id = '${org}') || '|' || (select status from jobs where slug = 'zelda-quorn-helper-${stamp}')`) === "0|0|closed", "both can be put back");
    const log = sql(`select string_agg(action || ' ' || detail::text, ',' order by created_at) from audit_events where actor_id = (select id from auth.users where email = '${rae}')`);
    ok(/^name\.hide .*job\.remove .*job\.put_back .*name\.show/.test(log) && !/quorn/i.test(log), "the audit log has every change, and not the name");

    // The terms.
    await a.goto(`${APP}/terms/api`);
    ok(await a.getByRole("heading", { name: /What isn't allowed/ }).first().isVisible() && !/registered address|Lawyer|draft/i.test(await a.locator("main").innerText()), "the API terms are up, with nothing left open");
    await snap("terms");
    await a.setViewportSize({ width: 390, height: 844 }); await snap("terms-phone");
    ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "and they fit a phone");
  } finally { await browser.close(); }
})().catch((e) => { console.error("CRASH", e.message); process.exit(1); });
