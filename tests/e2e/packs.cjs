// End-to-end on a real local Supabase: buying credits for the jobs API, with a small stand-in for Stripe. Sol runs out of
// credits, buys a pack and carries on; Rita is an admin, who sells and refunds. Run the same way as tests/e2e/billing.cjs,
// with the API on port 3101 (see "End-to-end tests" in docs/setup.md). Pass a folder to keep screenshots.
const { chromium } = require("playwright");
const { execSync } = require("child_process");
const { readFileSync } = require("fs");
const http = require("http");
const crypto = require("crypto");
const APP = "http://localhost:3100", API = "http://localhost:3101", MAIL = "http://127.0.0.1:54324", FAKE = "http://127.0.0.1:4243";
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
async function login(page, email) {
  await page.goto(`${APP}/login?method=code`);
  const at = new Date(Date.now() - 1000);
  await page.fill("#email", email);
  await page.click("button[type=submit]");
  await page.waitForSelector("#code");
  await page.fill("#code", await code(email, at));
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  if (page.url().includes("/welcome")) {
    await page.getByText("Find a job").click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/welcome"));
  }
}

// Stand-in for the Stripe API: checkout sessions, receipts and refunds.
const sessions = [];
let refunds = 0, refundsDown = false;
const given = [];
const stripe = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); };
    if (req.url.startsWith("/pay/")) { res.setHeader("Content-Type", "text/html"); return res.end("<h1>Stripe Checkout (stand-in)</h1>"); }
    if (req.headers.authorization !== "Bearer sk_test_local") { res.statusCode = 401; return json({ error: { message: "bad key" } }); }
    const p = new URLSearchParams(body);
    if (req.method === "POST" && req.url === "/v1/checkout/sessions") {
      const id = `cs_pack_${Date.now()}_${sessions.length}`;
      sessions.push({ id, order: p.get("client_reference_id"), for: p.get("metadata[for]"), amount: Number(p.get("line_items[0][price_data][unit_amount]")), name: p.get("line_items[0][price_data][product_data][name]"), email: p.get("customer_email"), success: p.get("success_url"), cancel: p.get("cancel_url") });
      return json({ id, url: `${FAKE}/pay/${id}` });
    }
    if (req.method === "GET" && req.url.startsWith("/v1/payment_intents/")) return json({ id: "pi", latest_charge: { receipt_url: "https://pay.stripe.com/receipts/test" } });
    if (req.method === "GET" && req.url.startsWith("/v1/refunds?")) return json({ data: given.filter((g) => req.url.includes(g.payment)).map((g) => ({ status: "succeeded", metadata: { order_id: g.order } })) });
    if (req.method === "POST" && req.url === "/v1/refunds") {
      if (refundsDown) { res.statusCode = 500; return json({ error: { message: "Stripe is down" } }); }
      refunds++; given.push({ payment: p.get("payment_intent"), amount: p.get("amount"), order: p.get("metadata[order_id]") });
      return json({ id: "re_1" });
    }
    res.statusCode = 404; json({ error: { message: "not here" } });
  });
});
const sign = (payload) => { const t = Math.floor(Date.now() / 1000); return `t=${t},v1=${crypto.createHmac("sha256", "whsec_local").update(`${t}.${payload}`).digest("hex")}`; };
async function webhook(event, signature) {
  const payload = JSON.stringify(event);
  const r = await fetch(`${APP}/api/stripe/webhook`, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": signature ?? sign(payload) }, body: payload });
  return { status: r.status, body: await r.json().catch(() => ({})) };
}
const paid = (s, more = {}) => ({ id: `evt_${s.id}`, type: "checkout.session.completed", data: { object: { id: s.id, client_reference_id: s.order, metadata: { order_id: s.order, for: s.for }, amount_total: s.amount, currency: "usd", payment_status: "paid", payment_intent: `pi_${s.id}`, ...more } } });

(async () => {
  await new Promise((r) => stripe.listen(4243, "127.0.0.1", r));
  const stamp = Date.now();
  const rita = `rita${stamp}@admin.test`, sol = `sol${stamp}@data.test`;
  // Orders from an earlier run on this local database would show up in the admin's list and total.
  sql(`delete from data_credits where order_id is not null; delete from data_agreements where order_id is not null; delete from data_orders; update app_settings set data_open = false, data_sales = false; insert into data_invites (email) values ('${sol}')`);
  const org = sql(`insert into orgs (name, slug) values ('Pack Works', 'pack-${stamp}') returning id`);
  sql(`insert into jobs (org_id, slug, title, description, status, source, external_id, apply_method, apply_url, published_at, eligible_countries)
    select '${org}', 'p-${stamp}-' || g, 'Pack job ' || g, 'x', 'published', 'ats', 'p' || g, 'external', 'https://pack.test/' || g, now() - make_interval(mins => g), '{CA}' from generate_series(1, 420) g`);
  const browser = await chromium.launch();
  const open = async () => { const p = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: shots ? 2 : 1, acceptDownloads: true })).newPage(); p.on("pageerror", (e) => ok(false, `page error: ${e.message}`)); return p; };
  const snap = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true }); };
  const phone = async (page, what) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await snap(page, `${what}-phone`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${what} fits a phone`);
    await page.setViewportSize({ width: 1280, height: 900 });
  };
  const agree = (page, name) => page.locator("dialog[open]").getByRole("button", { name, exact: true }).click();
  const terms = (page) => page.getByRole("checkbox", { name: /API Terms of Service/ });
  const pay = async (page) => { await terms(page).check(); await page.getByRole("button", { name: "Continue to payment" }).click(); await page.waitForURL(/4243\/pay\//); };
  const a = await open(), s = await open(), v = await open();
  try {
    await Promise.all([login(s, sol), (async () => { await sleep(1500); await login(a, rita); })()]);
    sql(`insert into platform_admins select id from auth.users where email = '${rita}'`);

    // Before packs are on sale.
    const start = async (page, name) => { await page.goto(`${APP}/data/account`); await page.fill("#name", name); await terms(page).check(); await page.getByRole("button", { name: "Create account" }).click(); await page.getByRole("heading", { name }).waitFor(); };
    await s.goto(`${APP}/data/account`);
    ok(!(await terms(s).isChecked()), "the box to agree to the terms isn't ticked in advance");
    await s.fill("#name", "Sol Data"); await s.locator("form", { has: s.locator("#name") }).evaluate((f) => { f.noValidate = true; });
    await s.getByRole("button", { name: "Create account" }).click();
    await s.getByText("Tick the box to agree to the API terms").waitFor();
    ok(sql(`select count(*) from data_accounts a join auth.users u on u.id = a.owner_id where u.email = '${sol}'`) === "0", "without it, the server makes no account");
    await start(s, "Sol Data"); await start(a, "Rita Data");
    ok(await s.getByText("Nothing in the last 30 days").isVisible(), "a new account has no use yet");
    await s.getByRole("link", { name: "See your credits" }).click();
    await s.getByText("Packs aren't on sale yet").waitFor();
    ok(!(await s.getByRole("button", { name: "Continue to payment" }).count()), "before sales: a customer sees that packs aren't on sale");
    await snap(s, "credits-closed");
    const uid = sql(`select id from auth.users where email = '${sol}'`), acc = sql(`select id from data_accounts where owner_id = '${uid}'`);
    const key = sql(`set request.jwt.claim.sub = '${uid}'; set request.jwt.claims = '{"sub":"${uid}","role":"authenticated"}'; set role authenticated; select create_data_key('test')`).split("\n").at(-1);
    const search = async (body) => { await sleep(520); const r = await fetch(`${API}/v1/jobs/search`, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: JSON.stringify({ company: org, ...body }) }); return { status: r.status, h: r.headers, body: await r.json() }; };
    const mails = () => Number(sql(`select count(*) from jobs_queue where payload->>'to' = '${sol}' and payload->>'kind' = 'api_low_credits'`));

    // Running out.
    let r = await search({ limit: 100 });
    r = await search({ limit: 100, next: r.body.next });
    ok(r.body.credits.left === 50 && mails() === 0, "a fifth of the credits left: no email yet");
    const next = r.body.next;
    r = await search({ limit: 1, next });
    await sleep(700);
    ok(r.body.credits.left === 49 && mails() === 1, "less than that: one email");
    ok(sql(`select payload->>'subject' from jobs_queue where payload->>'to' = '${sol}' and payload->>'kind' = 'api_low_credits'`) === "You have 49 API credits left" && !/Add credits/.test(sql(`select payload->>'text' from jobs_queue where payload->>'to' = '${sol}' and payload->>'kind' = 'api_low_credits'`)), "it says how many are left, and doesn't sell what isn't on sale");
    const after = r.body.next;
    r = await search({ limit: 100, next: after });
    await sleep(700);
    ok(r.status === 402 && !/add credits/.test(r.body.error.message) && mails() === 1, "a page that costs too much is refused, without a second email");

    // The admin tries it first, then opens the sale.
    await a.goto(`${APP}/data/account/credits`);
    ok(await a.getByText("Only Ocelot's admins see this for now").isVisible(), "an admin can try buying before anyone else");
    await pay(a);
    const trial = sessions.at(-1);
    ok(trial.amount === 1900 && trial.for === "jobs_api" && trial.name === "2,000 credits for the Ocelot API" && trial.email === rita, "Stripe gets the pack, its price and the buyer's email");
    ok((await webhook(paid(trial))).body.result === "credits added", "and the payment adds the credits");
    await v.goto(`${APP}/pricing`);
    ok(await v.getByText("Not on sale yet.").first().isVisible(), "the pricing page still says packs aren't on sale");
    await a.goto(`${APP}/admin/data`);
    await a.getByRole("button", { name: "Start selling" }).click();
    await agree(a, "Start selling");
    await a.getByText("On. Anyone with an account can buy a pack.").waitFor();
    ok(sql("select data_sales from app_settings") === "t", "the admin opens the sale");
    await v.reload(); await v.reload();
    ok(await v.getByText("Not on sale yet.").first().isVisible(), "pricing keeps asking for early access while only invited people can make an account");
    sql("update app_settings set data_open = true");
    await a.getByRole("button", { name: "Stop selling" }).click(); await agree(a, "Stop selling"); await a.getByRole("button", { name: "Start selling" }).waitFor();
    await a.getByRole("button", { name: "Start selling" }).click(); await agree(a, "Start selling"); await a.getByRole("button", { name: "Stop selling" }).waitFor();
    await sleep(300); await v.reload(); await sleep(500); await v.reload();
    const buy = v.getByRole("link", { name: "Buy credits" });
    ok(await buy.isVisible() && (await buy.getAttribute("href")) === "/data/account/credits?pack=2000" && !(await v.getByText("Not on sale yet").count()), "once everyone can, pricing sells the pack that's picked");
    await snap(v, "pricing-open");

    // Buying.
    r = await search({ limit: 100, next: after });
    ok(r.status === 402 && r.body.error.message.endsWith("You can add credits at https://joinocelot.com/data/account/credits."), "now the API says where to add credits");
    await s.goto(`${APP}/data/account/credits?pack=10000`);
    ok(await s.locator("input[value='10000']").isChecked(), "the pack picked on the pricing page is picked here too");
    await snap(s, "credits-open"); await phone(s, "credits");
    await s.getByText("2,000 for $19").click();
    await s.getByRole("button", { name: "Continue to payment" }).click();
    ok(!(await terms(s).isChecked()) && /credits/.test(s.url()) && sessions.length === 1, "nothing is sold before the terms are ticked");
    await pay(s);
    ok(sql(`select string_agg(place, ',' order by agreed_at) from data_agreements where account_id = '${acc}'`) === "account,purchase", "both agreements are on record");
    const one = sessions.at(-1);
    ok(sql(`select status || '|' || credits || '|' || amount_cents || '|' || account_id from data_orders where id = '${one.order}'`) === `pending|2000|1900|${acc}`, "an order waits while they pay");
    ok((await webhook(paid(one), "t=1,v1=00")).status === 400 && sql(`select status from data_orders where id = '${one.order}'`) === "pending", "a payment message without Stripe's signature is refused");
    ok((await webhook(paid(one, { payment_status: "unpaid" }))).body.waiting === true, "a payment that isn't finished waits");
    await s.goto(one.success);
    ok(await s.getByText("Payment received. Confirming with Stripe.").isVisible(), "back from Stripe, the page waits for the payment");
    ok((await webhook(paid(one))).body.result === "credits added" && (await webhook(paid(one))).body.result === "repeat", "the signed message adds the credits, once");
    await s.getByText("Your 2,000 new credits are ready to use").waitFor({ timeout: 15000 });
    ok(await s.getByText("2,049 left").isVisible(), "and the page shows them");
    ok(await s.getByRole("row", { name: /2,000 \$19 Paid/ }).getByRole("link", { name: "Receipt" }).isVisible(), "with the receipt");
    await snap(s, "credits-paid");

    r = await search({ limit: 100, next: after });
    ok(r.status === 200 && r.body.credits.used === 100 && r.body.credits.left === 1949, "the same search carries on where it stopped");
    r = await search({ limit: 1 });
    ok(r.h.get("x-ratelimit-limit") === "5" && !r.h.get("x-daily-limit"), "and paying lifts the limits");

    // Use by day.
    sql(`insert into data_usage (account_id, day, jobs, credits, calls) select '${acc}', (now() at time zone 'utc')::date - g, (g * 37) % 260 + 20, (g * 37) % 260, g % 9 + 1 from generate_series(1, 29) g where g % 7 not in (2, 3)`);
    await s.goto(`${APP}/data/account`);
    ok(await s.getByRole("link", { name: "Add credits" }).isVisible(), "the account page links to buying");
    const chart = s.getByRole("slider", { name: "Day" });
    await chart.focus();
    ok(/301 credits used, 302 jobs sent, 0 companies sent/.test(await chart.getAttribute("aria-valuetext")), "today's use is on the chart, and read out");
    await s.keyboard.press("ArrowLeft"); await s.keyboard.press("ArrowLeft");
    const box = await chart.boundingBox();
    await s.mouse.move(box.x + box.width * 0.5, box.y + 60);
    await s.getByText(/calls$/).last().waitFor();
    await snap(s, "account"); await phone(s, "account");
    await s.getByText("See the numbers").click();
    ok(await s.getByRole("table", { name: "Your use by day" }).getByRole("row").count() > 15, "the numbers are in a table too");

    // Settings: the email choice, what goes with the account, and the export.
    await s.goto(`${APP}/app/settings`);
    await s.getByText("When my API credits run low").click();
    await s.getByText("Saved", { exact: true }).waitFor();
    ok(sql(`select api_credits from notification_prefs where user_id = '${uid}'`) === "f", "low credit emails can be turned off");
    await s.getByRole("button", { name: "Delete account" }).click();
    ok(await s.locator("dialog[open]").getByText("1,949 bought credits").isVisible(), "deleting an account says how many bought credits would go");
    if (shots) await s.screenshot({ path: `${shots}/delete.png` });
    await s.getByRole("button", { name: "Cancel" }).click();
    const [file] = await Promise.all([s.waitForEvent("download"), s.getByRole("link", { name: "Export my data" }).click()]);
    const mine = JSON.parse(readFileSync(await file.path(), "utf8")).jobs_api;
    ok(mine.name === "Sol Data" && mine.payments.length === 1 && mine.payments[0].amount_cents === 1900 && mine.keys.length === 1 && mine.terms.length === 2 && !JSON.stringify(mine).includes(key), "the export has the account and its payments, and no key");

    // A payment for the wrong amount.
    await s.goto(`${APP}/data/account/credits`);
    await pay(s);
    const odd = sessions.at(-1);
    ok((await webhook(paid(odd, { amount_total: 100 }))).body.result === "amount mismatch", "a wrong amount buys nothing");
    await s.goto(odd.success);
    ok(await s.getByText("Something went wrong with that payment").isVisible(), "and the buyer is told");

    // Refunds.
    await a.goto(`${APP}/admin/data`);
    ok(await a.getByText("Money came in, but not the right amount").isVisible(), "the admin sees it");
    const solRow = a.getByRole("row", { name: /Sol Data 2,000 \d+ used \$19 Paid/ }), ritaRow = a.getByRole("row", { name: /Rita Data 2,000 \$19/ });
    ok(await solRow.getByRole("button", { name: "Refund unused" }).isVisible() && !(await solRow.getByRole("button", { name: "Refund", exact: true }).count()), "a pack that's partly used offers to refund the rest");
    await snap(a, "admin"); await phone(a, "admin");
    refundsDown = true;
    await ritaRow.getByRole("button", { name: "Refund" }).click(); await agree(a, "Refund");
    await ritaRow.getByText("Refund not finished").waitFor();
    ok(sql(`select count(*) from data_credits where order_id = '${trial.order}'`) === "0" && refunds === 0, "when Stripe is down, the credits are held back and the order waits");
    refundsDown = false;
    await ritaRow.getByRole("button", { name: "Refund" }).click(); await agree(a, "Refund");
    await ritaRow.getByText("Refunded", { exact: true }).waitFor();
    ok(refunds === 1 && sql(`select status from data_orders where id = '${trial.order}'`) === "refunded", "trying again finishes the refund");
    // The rest of a used pack. Stripe takes the money back but its answer gets lost, so the admin presses again.
    const unused = Number(sql(`select amount - used from data_credits where order_id = '${one.order}'`)), cents = Math.round((1900 * unused) / 2000), worth = `$${(cents / 100).toFixed(2)}`;
    refundsDown = true;
    const solAny = a.getByRole("row", { name: /Sol Data 2,000/ }).filter({ hasNotText: "not the right amount" });
    await solAny.getByRole("button", { name: "Refund unused" }).click();
    ok(await a.locator("dialog[open]").getByText(`Refund ${worth} to Sol Data?`).isVisible(), "the admin sees what goes back before it does");
    if (shots) await a.screenshot({ path: `${shots}/refund-part.png` });
    await agree(a, "Refund");
    await solAny.getByText("Refund not finished").waitFor();
    refundsDown = false;
    await solAny.getByRole("button", { name: "Refund", exact: true }).click(); await agree(a, "Refund");
    await solAny.getByText("Partly refunded").waitFor();
    ok(refunds === 2 && given[1].amount === String(cents) && given[1].order === one.order, "Stripe gets the amount, once");
    ok(sql(`select status || '|' || refund_cents || '|' || refund_credits from data_orders where id = '${one.order}'`) === `partly_refunded|${cents}|${unused}`, "the order says what went back");
    await s.goto(`${APP}/data/account/credits`);
    ok(await s.getByText(`${worth} for ${unused.toLocaleString("en-US")} unused credits`).isVisible() && await s.getByText("0 left", { exact: true }).first().isVisible(), "and so does the customer's page");
    await snap(s, "credits-part"); await a.setViewportSize({ width: 1280, height: 900 }); await snap(a, "admin-part");
    await a.goto(`${APP}/data/account/credits`);
    ok(await a.getByText("250 left", { exact: true }).isVisible() && await a.getByRole("row", { name: /\$19 Refunded/ }).isVisible(), "the buyer sees it too");
    await a.goto(`${APP}/admin/billing`);
    ok(await a.getByText(`API packs paid this month: $${((1900 - cents) / 100).toFixed(2)}`).isVisible(), "billing counts what's left after refunds");
    ok(sql(`select string_agg(action, ',' order by created_at) from audit_events where actor_id = (select id from auth.users where email = '${rita}')`) === "data.sales_on,data.sales_off,data.sales_on,data.refund,data.refund", "every change is in the audit log");
  } finally {
    sql("update app_settings set data_open = false, data_sales = false");
    await browser.close();
    stripe.close();
  }
})().catch((e) => { console.error("CRASH", e.message); process.exit(1); });
