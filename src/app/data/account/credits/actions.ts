"use server";

import { redirect } from "next/navigation";
import { agreedTo } from "@/lib/apiTerms";
import { packOf } from "@/lib/dataPacks";
import { say } from "@/lib/dbMessage";
import { SITE_URL } from "@/lib/env";
import { createPackCheckout, stripeEnv } from "@/lib/stripe";
import { createAdmin, currentUser } from "@/lib/supabase/server";

export type BuyState = { error?: string };

// Opens Stripe Checkout for one pack. The browser only names the pack; the price comes from the list on the server.
// The database checks the account, a suspension, the terms and whether packs are on sale (start_data_order), and only Stripe's
// signed message to the webhook adds the credits.
export async function buyCredits(_: BuyState, form: FormData): Promise<BuyState> {
  const pack = packOf(form.get("credits"));
  if (!pack) return { error: "Choose a pack." };
  const { user } = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };

  const db = createAdmin();
  const { data: order, error } = await db.rpc("start_data_order", { p_owner: user.id, p_credits: pack.credits, p_cents: pack.cents, p_terms: agreedTo(form) });
  if (error || !order) return { error: say(error, "That didn't work. Try again.") };

  const back = `${SITE_URL}/data/account/credits`;
  let url: string;
  try {
    const s = await createPackCheckout(stripeEnv(), { orderId: order, pack, email: user.email, successUrl: `${back}?order=${order}`, cancelUrl: back });
    // Without the session's id on the order, its payment wouldn't be accepted, so nobody is sent to pay before it's saved.
    const { error: notSaved } = await db.from("data_orders").update({ stripe_session_id: s.id }).eq("id", order);
    if (notSaved) throw notSaved;
    url = s.url;
  } catch (e) {
    console.error("pack checkout", e);
    await db.from("data_orders").update({ status: "failed" }).eq("id", order);
    return { error: e instanceof Error && /set up/.test(e.message) ? e.message : "Stripe didn't answer. Try again." };
  }
  redirect(url);
}
