// Stripe, without the SDK: the few calls Ocelot makes, the webhook signature check and the packages.
// Plain functions with no app imports, so tests can load them. Billing runs from Ocelot's Singapore company.

import { createHmac, timingSafeEqual } from "node:crypto";
import { PACK_MONTHS, type DataPack } from "./dataPacks.ts";
import { PACKAGES, type PaidPackage } from "./packages.ts";

// Stripe's form encoding: { line_items: [{ price_data: { currency: "usd" } }] } -> line_items[0][price_data][currency]=usd
export function formEncode(obj: Record<string, unknown>): string {
  const out: string[] = [];
  const walk = (v: unknown, key: string) => {
    if (v === undefined || v === null) return;
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${key}[${i}]`));
    else if (typeof v === "object") for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, key ? `${key}[${k}]` : k);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  };
  walk(obj, "");
  return out.join("&");
}

// Checks the Stripe-Signature header: t=<time>,v1=<hmac>[,v1=...]. Five minutes of clock difference at most.
export function verifyStripeSignature(payload: string, header: string | null, secret: string, nowSeconds = Math.floor(Date.now() / 1000), toleranceSeconds = 300): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!Number.isFinite(t) || !sigs.length || Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest();
  return sigs.some((s) => {
    const got = Buffer.from(s, "hex");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

// For tests: the header Stripe would send for this payload.
export function signStripePayload(payload: string, secret: string, t = Math.floor(Date.now() / 1000)): string {
  return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;
}

type Env = { secretKey?: string; apiUrl?: string; fetchImpl?: typeof fetch };

class StripeError extends Error {
  code?: string;
  constructor(status: number, error?: { code?: string; message?: string }) { super(`stripe ${status} ${error?.message ?? ""}`.trim()); this.code = error?.code; }
}

// once: Stripe answers a repeat with the same words the same way, without doing it twice.
async function call(env: Env, method: "GET" | "POST", path: string, params?: Record<string, unknown>, once?: string) {
  if (!env.secretKey) throw new Error("Payments aren't set up yet.");
  const base = (env.apiUrl || "https://api.stripe.com").replace(/\/$/, "");
  const q = method === "GET" && params ? `?${formEncode(params)}` : "";
  const res = await (env.fetchImpl ?? fetch)(`${base}/v1/${path}${q}`, {
    method,
    headers: { Authorization: `Bearer ${env.secretKey}`, "Content-Type": "application/x-www-form-urlencoded", ...(once ? { "Idempotency-Key": once } : {}) },
    body: method === "POST" && params ? formEncode(params) : undefined,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new StripeError(res.status, body?.error);
  return body;
}

type Buy = { orderId: string; email?: string | null; successUrl: string; cancelUrl: string };
// On the payment, so the webhook knows which kind of order it's for. Listings have no "for".
export const FOR_JOBS_API = "jobs_api";

async function checkout(env: Env, o: Buy, item: { name: string; description: string; cents: number }, about: Record<string, string> = {}): Promise<{ id: string; url: string }> {
  const metadata = { order_id: o.orderId, ...about };
  const s = await call(env, "POST", "checkout/sessions", {
    mode: "payment",
    client_reference_id: o.orderId,
    metadata,
    payment_intent_data: { metadata },
    customer_email: o.email ?? undefined,
    line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: item.cents, product_data: { name: item.name, description: item.description } } }],
    success_url: o.successUrl,
    cancel_url: o.cancelUrl,
  });
  if (!s?.id || !s?.url) throw new Error("stripe: no checkout address");
  return { id: s.id, url: s.url };
}

export function createCheckout(env: Env, o: Buy & { pkg: PaidPackage; jobTitle?: string | null }) {
  const p = PACKAGES[o.pkg];
  return checkout(env, o, { name: p.name, description: o.jobTitle ? `${o.jobTitle}. ${p.line}` : p.line, cents: p.cents });
}

// A pack of credits for the API (docs/m16-jobs-api.md).
export function createPackCheckout(env: Env, o: Buy & { pack: DataPack }) {
  return checkout(env, o, {
    name: `${o.pack.credits.toLocaleString("en-US")} credits for the Ocelot API`,
    description: `A job uses 1 credit, and a company with its tools and signals uses 3. They last ${PACK_MONTHS} months, and nothing renews by itself.`, cents: o.pack.cents,
  }, { for: FOR_JOBS_API });
}

export async function receiptUrl(env: Env, paymentIntent: string): Promise<string | null> {
  const pi = await call(env, "GET", `payment_intents/${encodeURIComponent(paymentIntent)}`, { expand: ["latest_charge"] });
  return pi?.latest_charge?.receipt_url ?? null;
}

// Fine to call again: a payment Stripe already sent back counts as refunded.
export async function refundPayment(env: Env, paymentIntent: string): Promise<void> {
  try { await call(env, "POST", "refunds", { payment_intent: paymentIntent }); } catch (e) {
    if (!(e instanceof StripeError && e.code === "charge_already_refunded")) throw e;
  }
}

// Part of a payment, for the unused credits of a pack. Stripe takes any number of these until the payment is used up, so
// a second try first looks for the refund of the first one. The key covers two presses at the same moment. It changes
// each hour, because Stripe also repeats its own errors for a day.
export async function refundPart(env: Env, o: { payment: string; cents: number; orderId: string; now?: Date }): Promise<void> {
  const list = await call(env, "GET", "refunds", { payment_intent: o.payment, limit: 100 }) as { data?: { status?: string; metadata?: { order_id?: string } }[] };
  if (!Array.isArray(list.data)) throw new Error("stripe: no list of refunds");
  if (list.data.some((r) => r.metadata?.order_id === o.orderId && r.status !== "failed" && r.status !== "canceled")) return;
  await call(env, "POST", "refunds", { payment_intent: o.payment, amount: o.cents, metadata: { order_id: o.orderId } },
    `part-${o.orderId}-${(o.now ?? new Date()).toISOString().slice(0, 13)}`);
}

export const stripeEnv = (): Env => ({ secretKey: process.env.STRIPE_SECRET_KEY, apiUrl: process.env.STRIPE_API_URL });
