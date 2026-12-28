import { verifyStripeSignature } from "@/lib/stripe";

export const dynamic = "force-dynamic";

// Claritia calls this when an email bounced, was marked as spam or couldn't be sent. The address stays in Claritia's
// Logs; only the email's id goes in ours (the same id as in email_log). Claritia signs the way Stripe does.
export async function POST(request: Request) {
  const body = await request.text();
  if (!verifyStripeSignature(body, request.headers.get("claritia-signature"), process.env.CLARITIA_WEBHOOK_SECRET ?? "")) return Response.json({ error: "Bad signature" }, { status: 401 });
  try {
    const e = JSON.parse(body) as { type?: string; data?: { id?: string } };
    if (/^email\.(bounced|complained|suppressed|failed)$/.test(e.type ?? "")) console.error(`An email didn't arrive: ${e.type}, Claritia id ${e.data?.id ?? "unknown"}`);
  } catch {
    return Response.json({ error: "Bad event" }, { status: 400 });
  }
  return Response.json({ received: true });
}
