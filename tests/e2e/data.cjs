// End-to-end on a real local Supabase: the jobs API's accounts, keys and credits. Vi is an admin, Dana buys data.
// Run the same way as tests/e2e/api.cjs, with the API on port 3101 (see "End-to-end tests" in docs/setup.md). Pass a folder to keep screenshots.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const APP = "http://localhost:3100", MAIL = "http://127.0.0.1:54324";
const shots = process.argv[2];
const sql = (q) => execSync(`psql postgres://postgres:postgres@127.0.0.1:54322/postgres -tAc "${q.replace(/"/g, '\\"')}"`).toString().trim();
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

async function login(page, email, intent) {
  await page.goto(`${APP}/login?method=code`);
  const at = new Date(Date.now() - 1000);
  await page.fill("#email", email);
  await page.click("button[type=submit]");
  await page.waitForSelector("#code");
  await page.fill("#code", await code(email, at));
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  if (intent && page.url().includes("/welcome")) {
    await page.getByText(intent).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/welcome"));
  }
}


const dialog = async (page, open, text, confirm) => {
  await page.getByRole("button", { name: open, exact: true }).first().click();
  if (text) await page.locator("dialog[open] input").fill(text);
  await page.locator("dialog[open]").getByRole("button", { name: confirm, exact: true }).click();
};

(async () => {
  const stamp = Date.now();
  const vi = `vi${stamp}@admin.test`, dana = `dana${stamp}@data.test`;
  sql("update app_settings set data_open = false");
  const browser = await chromium.launch();
  const open = async (opts) => { const c = await browser.newContext(opts); await c.grantPermissions(["clipboard-read", "clipboard-write"]); const p = await c.newPage(); p.on("pageerror", (e) => ok(false, `page error: ${e.message}`)); return p; };
  const snap = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); };
  const a = await open({ viewport: { width: 1280, height: 900 } }), d = await open({ viewport: { width: 1280, height: 900 } });

  await d.goto(`${APP}/data/account`);
  ok(d.url().includes("/login"), "signed out: sent to log in");
  await Promise.all([login(d, dana, "Find a job"), (async () => { await sleep(1500); await login(a, vi, "Find a job"); })()]);
  sql(`insert into platform_admins select id from auth.users where email = '${vi}'`);

  await d.goto(`${APP}/data/account`);
  ok(await d.getByText("New sign-ups are paused").isVisible(), "closed: Dana is told sign-ups are paused");
  await snap(d, "closed");
  await a.goto(`${APP}/data/account`);
  ok(await a.getByRole("button", { name: "Create account" }).isVisible(), "closed: an admin can already make an account");

  await a.goto(`${APP}/admin/data`);
  await dialog(a, "Invite someone", ` ${dana.toUpperCase()} `, "Send invite");
  await a.getByText(dana).first().waitFor();
  ok(sql(`select count(*) from jobs_queue where payload->>'to' = '${dana}' and payload->>'kind' = 'data_invite'`) === "1", "an admin invites Dana, and the email is queued");
  await d.reload();
  await snap(d, "create");
  await d.fill("#name", "Dana Data");
  await d.getByRole("checkbox", { name: /API Terms of Service/ }).check();
  await d.getByRole("button", { name: "Create account" }).click();
  await d.getByRole("heading", { name: "Dana Data" }).waitFor();
  ok(await d.getByText("250 left", { exact: true }).isVisible(), "a new account has 250 credits");

  await dialog(d, "Create a key", "Website", "Create key");
  await d.getByRole("button", { name: "Copy key" }).waitFor();
  const key = await d.getByLabel("Key", { exact: true }).inputValue();
  ok(/^ocelot_live_[0-9a-f]{64}$/.test(key), "the new key is shown");
  await d.getByRole("button", { name: "Copy key" }).click();
  await d.getByRole("button", { name: "Copied" }).waitFor();
  ok((await d.evaluate(() => navigator.clipboard.readText())) === key, "and copies");
  await snap(d, "key");
  await d.getByRole("button", { name: "I've saved it" }).click();
  await d.reload();
  ok(await d.getByText(`Ends in ${key.slice(-4)}`).isVisible(), "the list shows how it ends");
  ok(!(await d.content()).includes(key), "and never the key again");
  ok(sql(`select count(*) from api_key_account(encode(sha256(convert_to('${key}', 'UTF8')), 'hex'))`) === "1", "the key works on the server");
  await snap(d, "account");
  await d.getByRole("link", { name: "the docs", exact: true }).click();
  await d.getByRole("heading", { name: "4. Count jobs first" }).waitFor();
  await d.getByRole("button", { name: "Copy: Example" }).first().click();
  await d.getByText("Copied", { exact: true }).waitFor();
  const example = await d.evaluate(() => navigator.clipboard.readText());
  ok(/^curl https:\/\/api\.joinocelot\.com\/v1\/jobs\/count \\\n/.test(example), "the guide's examples copy");
  // The copied command, run for real against the local API.
  const run = JSON.parse(execSync(example.replace("https://api.joinocelot.com", "http://localhost:3101")+ " -s", { env: { ...process.env, OCELOT_API_KEY: key } }).toString());
  ok(typeof run.count === "number", "and run as they are");
  await snap(d, "guide");
  await d.setViewportSize({ width: 390, height: 844 });
  await snap(d, "guide-phone");
  ok(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the guide fits a phone");
  await d.setViewportSize({ width: 1280, height: 900 });
  await d.goto(`${APP}/data/account`);
  await d.setViewportSize({ width: 390, height: 844 });
  await snap(d, "account-phone");
  ok(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nothing runs off a phone screen");
  await d.setViewportSize({ width: 1280, height: 900 });

  await dialog(d, "Rename", "Dana Labs", "Save");
  await d.getByRole("heading", { name: "Dana Labs" }).waitFor();
  ok(true, "Dana renames her account");

  await a.goto(`${APP}/admin/data`);
  const row = a.getByRole("row", { name: new RegExp("Dana Labs") }).first();
  await row.getByRole("button", { name: "Give credits" }).click();
  await a.locator("dialog[open] input").fill("5,000");
  await a.locator("dialog[open]").getByRole("button", { name: "Give credits" }).click();
  await row.getByText("5,250").waitFor();
  ok(true, "an admin gives 5,000 credits");
  await snap(a, "admin");
  await a.setViewportSize({ width: 390, height: 844 });
  ok(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "nor does the admin page");
  await a.setViewportSize({ width: 1280, height: 900 });
  await row.getByRole("button", { name: "Suspend", exact: true }).click();
  await a.locator("dialog[open] input").fill("Resold the list");
  await a.locator("dialog[open]").getByRole("button", { name: "Suspend account" }).click();
  await row.getByText("Suspended", { exact: true }).waitFor();
  await d.reload();
  ok(await d.getByText("This account is suspended").isVisible() && await d.getByRole("button", { name: "Create a key" }).isDisabled(), "a suspended account is told, and can't make keys");
  await snap(d, "suspended");
  await row.getByRole("button", { name: "Lift suspension" }).click();
  await a.locator("dialog[open]").getByRole("button", { name: "Lift suspension" }).click();
  await row.getByRole("button", { name: "Suspend", exact: true }).waitFor();

  await d.reload();
  await d.getByRole("button", { name: "Switch off Website" }).click();
  await d.locator("dialog[open]").getByRole("button", { name: "Switch off key" }).click();
  await d.getByText("No keys yet.").waitFor();
  ok(sql(`select count(*) from api_key_account(encode(sha256(convert_to('${key}', 'UTF8')), 'hex'))`) === "0", "a key that's switched off stops working");

  await a.goto(`${APP}/admin/data`);
  await dialog(a, "Stop sending job text", null, "Leave text out");
  await a.getByRole("button", { name: "Send job text" }).waitFor();
  ok(sql("select data_texts from app_settings") === "f", "an admin can leave job text out");
  await dialog(a, "Send job text", null, "Send job text");
  await a.getByRole("button", { name: "Stop sending job text" }).waitFor();
  await a.getByRole("listitem").filter({ hasText: dana }).getByRole("button", { name: "Remove" }).click();
  await a.locator("dialog[open]").getByRole("button", { name: "Remove invite" }).click();
  await a.getByRole("listitem").filter({ hasText: dana }).waitFor({ state: "detached" });
  ok(true, "and take an invite back");
  ok(sql(`select count(*) from audit_events where action in ('data.invite', 'data.uninvite') and detail->>'email' = '${dana}'`) === "2"
    && Number(sql("select count(*) from audit_events where action in ('data.texts_off', 'data.texts_on') and created_at > now() - interval '5 minutes'")) >= 2, "each of those is in the audit log");

  const org = sql(`with o as (insert into orgs (name, slug) values ('Quiet Co', 'quiet-${stamp}') returning id) select id from o`).split("\n")[0];
  await a.goto(`${APP}/admin/companies/${org}`);
  await dialog(a, "Leave out of the API", "Their HR team, by email", "Leave out");
  await a.getByText(/^Left out since .*Their HR team, by email$/).waitFor();
  ok(sql(`select count(*) from data_hidden_orgs where org_id = '${org}'`) === "1", "an admin leaves a company out");
  await a.goto(`${APP}/admin/data`);
  ok(await a.getByRole("link", { name: "Quiet Co" }).first().isVisible(), "and sees it on the list");
  await d.goto(`${APP}/admin/data`);
  ok(await d.getByRole("heading", { name: "Companies left out" }).count() === 0, "Dana can't open the admin page");

  // Open to everyone: Nia was never invited, and signs up from the header.
  await dialog(a, "Open sign-ups", null, "Open sign-ups");
  await a.getByRole("button", { name: "Pause sign-ups" }).waitFor();
  ok(sql("select data_open from app_settings") === "t", "an admin opens sign-ups");
  const e = await open({ viewport: { width: 1280, height: 900 } }), nia = `nia${stamp}@data.test`, at = new Date(Date.now() - 1000);
  await e.goto(`${APP}/`);
  await e.locator("header").getByRole("link", { name: "Get API access" }).click();
  await e.waitForURL(/\/signup/);
  await e.getByRole("link", { name: /Email me a code/ }).click();
  await e.waitForURL(/method=code/);
  await e.fill("#email", nia);
  await e.click("button[type=submit]");
  await e.waitForSelector("#code");
  await e.fill("#code", await code(nia, at));
  await e.click("button[type=submit]");
  await e.waitForURL(`${APP}/data/account`);
  ok(true, "someone who signs up for the API goes straight there, without the job question");
  await e.locator("form input:not([type=checkbox]):not([type=hidden])").fill("Nia Apps");
  await e.getByRole("checkbox").check();
  await e.getByRole("button", { name: "Create account" }).click();
  await e.getByRole("heading", { name: "Nia Apps" }).waitFor();
  ok(true, "and makes an account without an invite");
  await dialog(a, "Pause sign-ups", null, "Pause sign-ups");
  await a.getByRole("button", { name: "Open sign-ups" }).waitFor();
  await e.reload();
  ok(await e.getByRole("heading", { name: "Nia Apps" }).isVisible() && sql("select data_open from app_settings") === "f", "pausing sign-ups leaves her account alone");
  ok(Number(sql("select count(*) from audit_events where action in ('data.signups_on', 'data.signups_off') and created_at > now() - interval '5 minutes'")) >= 2, "both are in the audit log");
  sql("update app_settings set data_open = false");
  await browser.close();
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
