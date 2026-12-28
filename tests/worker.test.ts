import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error plain JavaScript worker, no types
import { makeWorker } from "../scripts/worker.mjs";

type Call = { url: string; body: unknown };

// A fake Supabase and Resend: records every call and answers Resend with the given status.
function fake(resendStatus: number, tasks: unknown[], stage = "interviewing", claritiaKey = "", answer: unknown = null) {
  const calls: Call[] = [];
  const fetchImpl = async (url: string, init: { body?: string }) => {
    const body = init.body ? JSON.parse(init.body) : null;
    calls.push({ url, body });
    if (url.endsWith("/rpc/claim_queue")) return new Response(JSON.stringify(tasks));
    if (url.endsWith("/rpc/expire_jobs")) return new Response("0");
    if (url.includes("/applications?")) return new Response(JSON.stringify([{ hiring_stage: stage }]));
    if (url.includes("api.resend.com")) return new Response(JSON.stringify(resendStatus === 200 ? { id: "re_1" } : { message: "nope" }), { status: resendStatus });
    if (url.includes("tryclaritia.com")) return new Response(JSON.stringify(answer ?? { id: "tx_1", status: "queued" }), { status: resendStatus });
    return new Response("", { status: 201 });
  };
  const worker = makeWorker({ url: "https://db.test", key: "k", claritiaKey, resendKey: "re_key", fetchImpl, log: { log() {}, error() {} } });
  return { worker, calls, finish: () => calls.filter((c) => c.url.endsWith("/rpc/finish_queue")).map((c) => c.body), logs: () => calls.filter((c) => c.url.endsWith("/email_log")).map((c) => c.body) };
}

const task = { id: 7, kind: "email", attempts: 1, payload: { to: "a@b.c", user_id: null, kind: "team_invite", subject: "Hi", html: "<p>Hi</p>", text: "Hi", headers: { "List-Unsubscribe": "<x>" } } };

test("a sent email is logged and finished", async () => {
  const f = fake(200, [task]);
  await f.worker.tick();
  const resend = f.calls.find((c) => c.url.includes("api.resend.com"))!.body as Record<string, unknown>;
  assert.deepEqual(resend.headers, { "List-Unsubscribe": "<x>" });
  assert.deepEqual(f.finish(), [{ p_id: 7 }]);
  assert.equal((f.logs()[0] as { status: string; resend_id: string }).status, "sent");
  assert.equal((f.logs()[0] as { resend_id: string }).resend_id, "re_1");
});

test("with a Claritia key email goes there, once per task, and never to Resend", async () => {
  const f = fake(202, [task], "", "ck_1");
  await f.worker.tick();
  assert.ok(!f.calls.some((c) => c.url.includes("api.resend.com")));
  const call = f.calls.find((c) => c.url.includes("tryclaritia.com"))!;
  assert.equal(call.url, "https://app.tryclaritia.com/api/v1/emails/send");
  assert.deepEqual(call.body, { email: "product", from_name: "Ocelot", to: "a@b.c", subject: "Hi", html: "<p>Hi</p>", text: "Hi", headers: { "List-Unsubscribe": "<x>" }, idempotency_key: "ocelot:7" });
  assert.deepEqual(f.logs(), [{ user_id: null, to_email: "a@b.c", kind: "team_invite", status: "sent", resend_id: "tx_1" }]);
});

test("Claritia: a refusal stops, a busy moment is tried again, a blocked address is logged as skipped", async () => {
  const refused = fake(422, [task], "", "ck_1");
  await refused.worker.tick();
  assert.equal((refused.finish()[0] as { p_final: boolean }).p_final, true);
  for (const status of [409, 429, 503]) {
    const busy = fake(status, [task], "", "ck_1");
    await busy.worker.tick();
    assert.equal((busy.finish()[0] as { p_final: boolean }).p_final, false, String(status));
  }
  const blocked = fake(202, [task], "", "ck_1", { id: "tx_2", status: "suppressed" });
  await blocked.worker.tick();
  assert.equal((blocked.logs()[0] as { status: string }).status, "skipped");
  assert.deepEqual(blocked.finish(), [{ p_id: 7 }]);
});

test("Resend down: try again later", async () => {
  const f = fake(503, [task]);
  await f.worker.tick();
  const [fin] = f.finish() as { p_final: boolean; p_error: string }[];
  assert.equal(fin.p_final, false);
  assert.match(fin.p_error, /resend 503/);
  assert.deepEqual(f.logs(), []);
});

test("a bad address stops right away and is logged as failed", async () => {
  const f = fake(422, [task]);
  await f.worker.tick();
  assert.equal((f.finish()[0] as { p_final: boolean }).p_final, true);
  assert.equal((f.logs()[0] as { status: string }).status, "failed");
});

test("rate limited: try again later", async () => {
  const f = fake(429, [task]);
  await f.worker.tick();
  assert.equal((f.finish()[0] as { p_final: boolean }).p_final, false);
});

test("the fifth failure is the last", async () => {
  const f = fake(503, [{ ...task, attempts: 5 }]);
  await f.worker.tick();
  assert.equal((f.finish()[0] as { p_final: boolean }).p_final, true);
});

test("an unknown task kind stops right away", async () => {
  const f = fake(200, [{ ...task, kind: "mystery" }]);
  await f.worker.tick();
  assert.equal((f.finish()[0] as { p_final: boolean }).p_final, true);
});

const stageTask = { ...task, payload: { ...task.payload, kind: "stage_interviewing", only_if_stage: { application_id: "app-1", stage: "interviewing" } } };

test("a stage email sends when the stage is still the same", async () => {
  const f = fake(200, [stageTask], "interviewing");
  await f.worker.tick();
  assert.ok(f.calls.some((c) => c.url.includes("api.resend.com")));
  assert.equal((f.logs()[0] as { status: string }).status, "sent");
});

test("a stage email is dropped when the company moved the applicant again", async () => {
  const f = fake(200, [stageTask], "rejected");
  await f.worker.tick();
  assert.ok(!f.calls.some((c) => c.url.includes("api.resend.com")));
  assert.equal((f.logs()[0] as { status: string }).status, "skipped");
  assert.deepEqual(f.finish(), [{ p_id: 7 }]);
});

test("the hourly run calls the app with the cron key, once an hour", async () => {
  const { cronToken } = await import("../src/lib/cronToken.ts");
  const calls: { url: string; method?: string; auth?: string }[] = [];
  let clock = 10_000_000;
  let passOk = false;
  const fetchImpl = async (url: string, init: { method?: string; headers?: Record<string, string> }) => {
    calls.push({ url, method: init.method, auth: init.headers?.Authorization });
    if (url.endsWith("/rest/v1/cron_passes")) return new Response("", { status: passOk ? 201 : 500 });
    if (url.endsWith("/rpc/claim_queue")) return new Response("[]");
    if (url.endsWith("/rpc/expire_jobs")) return new Response("0");
    return new Response("{}");
  };
  const worker = makeWorker({ url: "https://db.test", key: "service-key", siteUrl: "https://app.test/", fetchImpl, now: () => clock, log: { log() {}, error() {} } });
  const cronCalls = (method = "POST") => calls.filter((c) => c.url === "https://app.test/api/cron" && c.method === method);
  await worker.tick();
  assert.equal(cronCalls().length, 1);
  assert.equal(cronCalls()[0].auth, `Bearer ${cronToken("service-key")}`, "without a saved pass, the older key");
  clock += 59 * 60_000;
  await worker.tick();
  assert.equal(cronCalls().length, 1, "not again within the hour");
  assert.equal(cronCalls("PUT").length, 1, "in between, it only asks for the job boards to go on");
  clock += 2 * 60_000;
  passOk = true;
  await worker.tick();
  assert.equal(cronCalls().length, 2);
  assert.equal(cronCalls("PUT").length, 1, "the hourly call starts the boards itself");
  assert.match(cronCalls()[1].auth ?? "", /^Bearer [0-9a-f]{48}$/, "with a saved pass, the pass");
});

test("the hourly call goes to CRON_URL when it's set, and email links keep the site address", async () => {
  const urls: string[] = [];
  const fetchImpl = async (url: string) => {
    urls.push(url);
    if (url.endsWith("/rpc/claim_queue")) return new Response("[]");
    if (url.endsWith("/rpc/expire_jobs")) return new Response("0");
    return new Response("{}");
  };
  const worker = makeWorker({ url: "https://db.test", key: "service-key", siteUrl: "https://app.test", cronUrl: "http://ocelot-jobs:3000/", fetchImpl, log: { log() {}, error() {} } });
  await worker.tick();
  assert.ok(urls.includes("http://ocelot-jobs:3000/api/cron"));
  assert.ok(!urls.includes("https://app.test/api/cron"));
});
