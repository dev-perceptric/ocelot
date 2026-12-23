import { test } from "node:test";
import assert from "node:assert/strict";
import { dollars } from "../src/lib/packages.ts";
import { DATA_PACKS, packOf } from "../src/lib/dataPacks.ts";
import { createCheckout, createPackCheckout, formEncode, refundPart, refundPayment, signStripePayload, verifyStripeSignature } from "../src/lib/stripe.ts";

test("form encoding follows Stripe's nested keys", () => {
  assert.equal(formEncode({ mode: "payment", metadata: { order_id: "o1" }, line_items: [{ quantity: 1, price_data: { unit_amount: 4900 } }], skip: undefined }),
    "mode=payment&metadata%5Border_id%5D=o1&line_items%5B0%5D%5Bquantity%5D=1&line_items%5B0%5D%5Bprice_data%5D%5Bunit_amount%5D=4900");
});

test("webhook signatures: right secret and fresh time only", () => {
  const body = '{"id":"evt_1"}';
  const now = 1_800_000_000;
  const header = signStripePayload(body, "whsec_test", now);
  assert.ok(verifyStripeSignature(body, header, "whsec_test", now));
  assert.ok(verifyStripeSignature(body, `${header},v1=deadbeef`, "whsec_test", now), "any matching v1 counts");
  assert.ok(!verifyStripeSignature(body, header, "whsec_other", now), "wrong secret");
  assert.ok(!verifyStripeSignature(body + " ", header, "whsec_test", now), "changed body");
  assert.ok(!verifyStripeSignature(body, header, "whsec_test", now + 301), "too old");
  assert.ok(!verifyStripeSignature(body, null, "whsec_test", now));
  assert.ok(!verifyStripeSignature(body, "t=abc,v1=zz", "whsec_test", now));
});

test("checkout sends the order id, the price and the return addresses", async () => {
  let sent = "";
  const fetchImpl = (async (_url: string, init: { body: string }) => { sent = init.body; return new Response(JSON.stringify({ id: "cs_1", url: "https://checkout.test/cs_1" })); }) as unknown as typeof fetch;
  const s = await createCheckout({ secretKey: "sk_test", fetchImpl }, { orderId: "o1", pkg: "featured", jobTitle: "SDR", successUrl: "https://x/ok", cancelUrl: "https://x/no" });
  assert.deepEqual(s, { id: "cs_1", url: "https://checkout.test/cs_1" });
  const p = new URLSearchParams(sent);
  assert.equal(p.get("client_reference_id"), "o1");
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "9900");
  assert.equal(p.get("success_url"), "https://x/ok");
  await assert.rejects(createCheckout({}, { orderId: "o1", pkg: "standard", successUrl: "a", cancelUrl: "b" }), /aren't set up/);
});

test("a pack for the API says what it is, so the webhook can tell it from a listing", async () => {
  let sent = "";
  const fetchImpl = (async (_url: string, init: { body: string }) => { sent = init.body; return new Response(JSON.stringify({ id: "cs_2", url: "https://checkout.test/cs_2" })); }) as unknown as typeof fetch;
  await createPackCheckout({ secretKey: "sk_test", fetchImpl }, { orderId: "o2", pack: DATA_PACKS[1], email: "dana@data.test", successUrl: "https://x/ok", cancelUrl: "https://x/no" });
  const p = new URLSearchParams(sent);
  assert.equal(p.get("client_reference_id"), "o2");
  assert.equal(p.get("metadata[for]"), "jobs_api");
  assert.equal(p.get("mode"), "payment", "once, never a subscription");
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "5900");
  assert.equal(p.get("line_items[0][price_data][product_data][name]"), "10,000 credits for the Ocelot API");
  await assert.rejects(createPackCheckout({}, { orderId: "o2", pack: DATA_PACKS[0], successUrl: "a", cancelUrl: "b" }), /aren't set up/);
});

test("only a pack on the price list can be bought", () => {
  assert.deepEqual(packOf("10000"), { credits: 10_000, cents: 5900 });
  for (const bad of ["", "9999", "10,000", "1e4", "-2000", null, undefined, "2000 "]) assert.equal(packOf(bad), null, String(bad));
});

test("trying a refund again is fine when Stripe already sent the money back", async () => {
  const answers = (code: string) => (async () => new Response(JSON.stringify({ error: { code, message: "Charge has already been refunded." } }), { status: 400 })) as unknown as typeof fetch;
  await refundPayment({ secretKey: "sk_test", fetchImpl: answers("charge_already_refunded") }, "pi_1");
  await assert.rejects(refundPayment({ secretKey: "sk_test", fetchImpl: answers("charge_disputed") }, "pi_1"), /stripe 400/);
});

test("the unused part of a pack goes back once", async () => {
  type Sent = { method: string; url: string; body?: string; key?: string };
  const stripe = (before: unknown) => {
    const sent: Sent[] = [];
    const fetchImpl = (async (url: string, init: { method: string; body?: string; headers: Record<string, string> }) => {
      sent.push({ method: init.method, url, body: init.body, key: init.headers["Idempotency-Key"] });
      return new Response(JSON.stringify(init.method === "GET" ? before : { id: "re_1" }));
    }) as unknown as typeof fetch;
    return { sent, env: { secretKey: "sk_test", fetchImpl } };
  };
  const part = { payment: "pi_1", cents: 1805, orderId: "o1", now: new Date("2026-12-23T10:59:00Z") };
  const first = stripe({ data: [{ status: "failed", metadata: { order_id: "o1" } }, { status: "succeeded", metadata: { order_id: "o2" } }] });
  await refundPart(first.env, part);
  assert.match(first.sent[0].url, /refunds\?payment_intent=pi_1/);
  const p = new URLSearchParams(first.sent[1].body);
  assert.deepEqual([p.get("payment_intent"), p.get("amount"), p.get("metadata[order_id]"), first.sent[1].key], ["pi_1", "1805", "o1", "part-o1-2026-12-23T10"]);
  const again = stripe({ data: [{ status: "pending", metadata: { order_id: "o1" } }] });
  await refundPart(again.env, part);
  assert.equal(again.sent.length, 1, "Stripe already has it, so nothing more is sent");
  await assert.rejects(refundPart(stripe({}).env, part), /no list/);
});

test("prices read as dollars", () => {
  assert.equal(dollars(4900), "$49");
  assert.equal(dollars(9950), "$99.50");
});

test("the cron key matches only the same secret", async () => {
  const { checkCronToken, cronToken } = await import("../src/lib/cronToken.ts");
  const t = cronToken("secret-a");
  assert.ok(checkCronToken(`Bearer ${t}`, "secret-a"));
  assert.ok(!checkCronToken(`Bearer ${t}`, "secret-b"));
  assert.ok(!checkCronToken(null, "secret-a") && !checkCronToken(`Bearer ${t}`, undefined) && !checkCronToken("Bearer x", "secret-a"));
});
