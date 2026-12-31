// The bot check on every form that asks the sign-in server for something, with Cloudflare's real test keys.
// Needs the app started with TURNSTILE_SITE_KEY=1x00000000000000000000AA (always passes), and the local auth server with
// [auth.captcha] in supabase/config.toml: enabled = true, provider = "turnstile", secret = "1x0000000000000000000000000000000AA".
// ASK_APP is the same app with the key 3x00000000000000000000FF, which asks for a click. Optional.
const { chromium } = require("playwright");
const APP = process.env.APP || "http://localhost:3100", ASK = process.env.ASK_APP, MAIL = process.env.MAIL || "http://127.0.0.1:54324";
const shots = process.argv[2];
let failed = 0;
const ok = (good, what) => { console.log(good ? "ok  " : "FAIL", what); if (!good) failed++; };
const PASS = "a-long-password-1", NO = "We couldn't check that you're a person";

async function code(to, since) {
  for (let i = 0; i < 40; i++) {
    const { messages = [] } = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:" + to)}`)).json();
    const m = messages.find((x) => new Date(x.Created) >= since);
    if (m) return (await (await fetch(`${MAIL}/api/v1/message/${m.ID}`)).json()).Text.match(/\b(\d{6})\b/)?.[1] ?? "link";
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("no email to " + to);
}

(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
  const browser = await chromium.launch({ proxy });
  const open = async (width = 1280) => {
    const p = await (await browser.newContext({ viewport: { width, height: 860 }, ignoreHTTPSErrors: Boolean(proxy) })).newPage();
    p.setDefaultTimeout(20000);
    p.on("pageerror", (e) => { console.log("PAGE ERROR", e.message); failed++; });
    return p;
  };
  const stamp = Date.now(), ida = `ida${stamp}@check.test`, otto = `otto${stamp}@check.test`;

  let p = await open(), at = new Date();
  await p.goto(`${APP}/signup?next=/data/account`);
  await p.fill("#email", ida);
  await p.fill("#password", "short");
  await p.click("button[type=submit]");
  await p.getByText("Use at least 8 characters.").waitFor();
  await p.fill("#password", PASS);
  await p.click("button[type=submit]");
  await p.waitForSelector("#code");
  ok(true, "signing up works, also after a mistake");
  await code(ida, at);
  await p.waitForTimeout(1500);
  at = new Date();
  await p.getByRole("button", { name: "Send a new code" }).click();
  const fresh = await code(ida, at);
  ok(/^\d{6}$/.test(fresh), "asking for a new code works");
  await p.fill("#code", fresh);
  await p.click("button[type=submit]");
  await p.waitForURL(`${APP}/data/account`);
  ok(true, "and the code creates the account");

  p = await open();
  await p.goto(`${APP}/login?next=/data/account`);
  await p.fill("#email", ida);
  await p.fill("#password", "wrong-password");
  await p.click("button[type=submit]");
  await p.getByText("don't match").waitFor();
  await p.fill("#password", PASS);
  await p.click("button[type=submit]");
  await p.waitForURL(`${APP}/data/account`);
  ok(true, "logging in works, also after a wrong password");

  p = await open();
  at = new Date();
  await p.goto(`${APP}/login?method=code&next=/data/account`);
  await p.fill("#email", otto);
  await p.click("button[type=submit]");
  await p.waitForSelector("#code");
  await code(otto, at);
  await p.waitForTimeout(1500);
  at = new Date();
  await p.getByRole("button", { name: "Send a new email" }).click();
  await p.fill("#code", await code(otto, at));
  await p.click("button[type=submit]");
  await p.waitForURL(`${APP}/data/account`);
  ok(true, "a code by email works, and so does a second one");

  p = await open();
  at = new Date();
  await p.goto(`${APP}/forgot-password`);
  await p.fill("#email", ida);
  await p.click("button[type=submit]");
  await p.getByText("we sent it a link").waitFor();
  ok(Boolean(await code(ida, at)), "a password reset is sent");

  // An ad blocker that stops the check: say so on every form, and never claim an email went out.
  p = await open();
  await p.route("https://challenges.cloudflare.com/**", (r) => r.abort());
  for (const [path, password] of [["/signup", 1], ["/login", 1], ["/login?method=code", 0], ["/forgot-password", 0]]) {
    await p.goto(APP + path);
    await p.fill("#email", ida);
    if (password) await p.fill("#password", PASS);
    await p.click("button[type=submit]");
    await p.getByText(NO).waitFor();
    ok(await p.getByRole("button", { name: /^(Create account|Log in|Email me a code|Email me a link)$/ }).isEnabled(), `${path} says when the check is blocked, and can be tried again`);
  }

  if (ASK) {
    p = await open(390);
    await p.goto(`${ASK}/signup`);
    await p.getByText("One quick check that you're a person:").waitFor();
    await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the question fits a phone");
    if (shots) await p.screenshot({ path: `${shots}/ask-phone.png`, fullPage: true });
  }
  await browser.close();
  console.log(failed ? `${failed} failed` : "The bot check works.");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
