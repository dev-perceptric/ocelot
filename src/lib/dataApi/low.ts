import "server-only";
import { queueEmail } from "@/lib/email/send";
import { lowCredits } from "@/lib/email/templates";
import { SITE_URL } from "@/lib/env";
import { createAdmin } from "@/lib/supabase/server";

// Free credits arrive on the 1st of each month, counted in UTC.
export const nextFree = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "long" });

// Tells an account's owner that credits are low. The database already noted that they were told (private.data_low), so
// if the email can't be queued, that note is taken back and the next call tries again.
export async function tellLow(account: string, left: number) {
  const db = createAdmin();
  try {
    const [{ data: who, error }, { data: settings }] = await Promise.all([
      db.from("data_accounts").select("name, owner_id").eq("id", account).single(),
      db.from("app_settings").select("data_sales").maybeSingle(),
    ]);
    if (error) throw error;
    const { data: owner, error: noOwner } = await db.from("profiles").select("email").eq("id", who.owner_id).single();
    if (noOwner) throw noOwner;
    if (!owner.email) return;
    await queueEmail({
      to: owner.email, userId: who.owner_id, kind: "api_low_credits",
      email: lowCredits({ account: who.name, left, sales: settings?.data_sales === true, free: nextFree(), url: `${SITE_URL}/data/account/credits`, siteUrl: SITE_URL }),
    });
  } catch (e) {
    console.error("low credits email", e);
    await db.from("data_accounts").update({ low_mailed_at: null }).eq("id", account);
  }
}
