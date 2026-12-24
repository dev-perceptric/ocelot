import "server-only";
import { currentUser } from "@/lib/supabase/server";

// The signed-in person's jobs API account, read with their own access. The layout already sent visitors to log in.
export async function myDataAccount() {
  const { supabase, user } = await currentUser();
  if (!user) return null;
  const { data: account, error } = await supabase.from("data_accounts").select("id, name, suspended_at, unlimited").eq("owner_id", user.id).maybeSingle();
  if (error) throw error;
  return { supabase, user, account };
}
type Mine = NonNullable<Awaited<ReturnType<typeof myDataAccount>>>;

// Whether this person can buy packs: everyone once sales are on, and Ocelot's admins before that, to try it.
export async function buying(supabase: Mine["supabase"]): Promise<"on" | "admins" | "off"> {
  const [{ data: settings }, { data: admin }] = await Promise.all([supabase.from("app_settings").select("data_sales").maybeSingle(), supabase.rpc("is_admin")]);
  return settings?.data_sales ? "on" : admin ? "admins" : "off";
}

// Months and days are counted in UTC, so the dates on these pages are too.
export const utcDay = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
