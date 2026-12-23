// End-to-end on a real local Supabase: an admin tells everyone with an account about a change to the Terms, once.
// Run the same way as tests/e2e/removals.cjs. Pass a folder to keep screenshots.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const APP = "http://localhost:3100", MAIL = "http://127.0.0.1:54324";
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
  const stamp = Date.now(), ada = `ada${stamp}@admin.test`, KIND = "terms_notice_2027_02";
  sql(`delete from jobs_queue where payload->>'kind' = '${KIND}'; delete from email_log where kind = '${KIND}';
    insert into auth.users (id, email, email_confirmed_at, aud, role) select gen_random_uuid(), 'n' || g || '-${stamp}@people.test', now(), 'authenticated', 'authenticated' from generate_series(1, 90) g;
    insert into auth.users (id, email, aud, role) values (gen_random_uuid(), 'never-${stamp}@people.test', 'authenticated', 'authenticated')`);
  const browser = await chromium.launch();
  const a = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: shots ? 2 : 1 })).newPage();
  a.on("pageerror", (e) => ok(false, `page error: ${e.message}`));
  try {
    await a.goto(`${APP}/login?method=code`);
    const at = new Date(Date.now() - 1000);
    await a.fill("#email", ada); await a.click("button[type=submit]"); await a.waitForSelector("#code");
    await a.fill("#code", await code(ada, at)); await a.click("button[type=submit]");
    await a.waitForURL((u) => !u.pathname.startsWith("/login"));
    sql(`insert into platform_admins select id from auth.users where email = '${ada}'`);
    const people = Number(sql("select count(*) from auth.users where email is not null and email_confirmed_at is not null"));
    await a.goto(`${APP}/admin/emails`);
    const press = a.getByRole("button", { name: "Send the notice" }), box = a.locator("dialog[open]");
    await press.click();
    ok(await box.getByText(`Email ${people} people?`).isVisible(), "the admin sees how many people get it");
    if (shots) await a.screenshot({ path: `${shots}/notice.png` });
    await box.getByRole("button", { name: "Cancel" }).click();
    ok(sql(`select count(*) from jobs_queue where payload->>'kind' = '${KIND}'`) === "0", "and nothing goes out before they say yes");
    await press.click(); await box.getByRole("button", { name: "Send the notice" }).click();
    await a.getByText(`${people} emails are on the way.`).waitFor();
    ok(sql(`select count(*) || '|' || count(distinct payload->>'to') from jobs_queue where payload->>'kind' = '${KIND}'`) === `${people}|${people}`, "everyone gets one");
    ok(sql(`select count(*) from jobs_queue where payload->>'kind' = '${KIND}' and payload->>'to' = 'never-${stamp}@people.test'`) === "0", "except someone who never confirmed their email");
    ok(sql(`select max(c) || '' from (select count(*) c from jobs_queue where payload->>'kind' = '${KIND}' group by run_at) x`) === "80", "80 a day at most");
    await a.reload();
    ok(await a.getByText("Everyone with an account has it").isVisible() && !(await press.count()), "then there's nobody left to send it to");
    await a.goto(`${APP}/terms#law`);
    ok(await a.getByText("This Section 11 takes effect on 1 February 2027.").isVisible(), "the Terms show the new section and its date");
    if (shots) await a.screenshot({ path: `${shots}/law.png` });
  } finally {
    sql(`delete from jobs_queue where payload->>'kind' = '${KIND}'; delete from auth.users where email like '%-${stamp}@people.test'`);
    await browser.close();
  }
})().catch((e) => { console.error("CRASH", e.message); process.exit(1); });
