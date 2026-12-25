// The Ocelot worker. Every minute: close jobs past their end date, then run due tasks from jobs_queue.
// Every hour: ask the app to queue alerts, reminders and digests (POST /api/cron with a key made from the service role secret).
// Every minute in between: ask it to go on with the job boards (PUT /api/cron), which starts a round if none is running.
// On the VPS both calls go to ocelot-jobs (CRON_URL), a copy of the app with no public address, so the board work never
// slows the site visitors use (deploy/ocelot-jobs).
// Talks to Supabase over its REST API with the service role key, so it needs no packages.
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY (for email), EMAIL_FROM.

import { createHmac, randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";

// A task fails for good (no more retries) when trying again can't help.
export class FinalError extends Error {}

export function makeWorker({ url, key, resendKey, from = "Ocelot <hello@joinocelot.com>", siteUrl = "https://joinocelot.com", cronUrl = siteUrl, cronEveryMs = 3_600_000, fetchImpl = fetch, log = console, now = () => Date.now() }) {
  let lastCron = 0;
  const cronKey = createHmac("sha256", key).update("ocelot-cron-v1").digest("hex");
  const rest = (path, init = {}) =>
    fetchImpl(`${url}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init.headers },
    });

  async function rpc(name, args = {}) {
    const res = await rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
    if (!res.ok) throw new Error(`${name}: ${res.status} ${await res.text()}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function logEmail(row) {
    const res = await rest("email_log", { method: "POST", body: JSON.stringify(row), headers: { Prefer: "return=minimal" } });
    if (!res.ok) log.error(`email_log insert failed: ${res.status}`);
  }

  // One handler per task kind. Throw to retry later (backs off, stops after 5 tries); throw FinalError to stop now.
  const handlers = {
    async email(p) {
      // Stage emails wait a few minutes. If the company moved the applicant again meanwhile, this one is out of date.
      if (p.only_if_stage) {
        const { application_id, stage } = p.only_if_stage;
        const res = await rest(`applications?id=eq.${encodeURIComponent(application_id)}&select=hiring_stage`);
        if (!res.ok) throw new Error(`stage check ${res.status}`);
        const [row] = await res.json();
        if (row?.hiring_stage !== stage) {
          await logEmail({ user_id: p.user_id ?? null, to_email: p.to, kind: p.kind ?? "email", status: "skipped", error: "stage changed before sending" });
          return;
        }
      }
      if (!resendKey) throw new Error("RESEND_API_KEY is not set");
      const res = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: p.to, subject: p.subject, html: p.html, text: p.text, headers: p.headers ?? {} }),
      });
      const body = await res.text();
      if (!res.ok) {
        const message = `resend ${res.status} ${body.slice(0, 300)}`;
        // 4xx means the email itself is wrong (bad address, bad content); only rate limits are worth retrying.
        const final = res.status >= 400 && res.status < 500 && res.status !== 429;
        if (final) await logEmail({ user_id: p.user_id ?? null, to_email: p.to, kind: p.kind ?? "email", status: "failed", error: message });
        throw final ? new FinalError(message) : new Error(message);
      }
      let id = null;
      try { id = JSON.parse(body).id ?? null; } catch {}
      await logEmail({ user_id: p.user_id ?? null, to_email: p.to, kind: p.kind ?? "email", status: "sent", resend_id: id });
    },
  };

  async function cron() {
    const hourly = now() - lastCron >= cronEveryMs;
    if (hourly) lastCron = now();
    const name = hourly ? "hourly" : "boards";
    try {
      // A one-time pass in the database proves this is the worker, whatever server key each app holds.
      const pass = randomBytes(24).toString("hex");
      const made = await rest("cron_passes", { method: "POST", body: JSON.stringify({ token: pass }), headers: { Prefer: "return=minimal" } });
      const auth = made.ok ? pass : cronKey;
      if (!made.ok) log.error(`cron pass not saved: ${made.status}`);
      const res = await fetchImpl(`${cronUrl.replace(/\/$/, "")}/api/cron`, { method: hourly ? "POST" : "PUT", headers: { Authorization: `Bearer ${auth}` } });
      const body = await res.text();
      if (!res.ok) log.error(`${name} call failed: ${res.status} ${body.slice(0, 200)}`);
      // Most minutes a round is already going, and that isn't worth a line in the logs.
      else if (hourly || body.includes("started")) log.log(`${name}: ${body}`);
    } catch (err) {
      log.error(`${name} call failed:`, err.message);
    }
  }

  async function tick() {
    const expired = await rpc("expire_jobs");
    if (expired) log.log(`expired ${expired} job(s)`);
    await cron();

    const tasks = (await rpc("claim_queue", { p_limit: 10 })) ?? [];
    for (const t of tasks) {
      const handler = handlers[t.kind];
      try {
        if (!handler) throw new FinalError(`no handler for ${t.kind}`);
        await handler(t.payload);
        await rpc("finish_queue", { p_id: t.id });
      } catch (err) {
        const final = err instanceof FinalError || t.attempts >= 5;
        log.error(`task ${t.id} (${t.kind}) failed${final ? " for good" : ""}:`, err.message);
        await rpc("finish_queue", { p_id: t.id, p_error: String(err.message).slice(0, 500), p_final: final });
      }
    }
    return tasks.length;
  }

  return { tick, handlers };
}

async function main() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    process.exit(1);
  }
  const siteUrl = process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  const worker = makeWorker({ url, key, resendKey: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM, siteUrl, cronUrl: process.env.CRON_URL ?? siteUrl });
  const tickMs = Number(process.env.TICK_MS ?? 60_000);

  let stopping = false;
  process.on("SIGTERM", () => { stopping = true; });
  process.on("SIGINT", () => { stopping = true; });

  console.log("ocelot worker started");
  while (!stopping) {
    try {
      await worker.tick();
    } catch (err) {
      console.error("tick failed:", err.message);
    }
    for (let waited = 0; waited < tickMs && !stopping; waited += 1000) await new Promise((r) => setTimeout(r, 1000));
  }
  console.log("ocelot worker stopped");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
