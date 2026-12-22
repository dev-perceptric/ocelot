import "server-only";
import { supabaseReady } from "@/lib/env";
import { createVisitor } from "@/lib/supabase/server";

// What a visitor can do with the jobs API today, for pages anyone can open: make an account (open), and buy packs (sales).
// When this can't be read, the page says "not yet", so it never offers something that doesn't work.
export async function apiDoors(): Promise<{ open: boolean; sales: boolean }> {
  if (!supabaseReady) return { open: false, sales: false };
  const { data } = await createVisitor().from("app_settings").select("data_open, data_sales").maybeSingle();
  return { open: data?.data_open === true, sales: data?.data_open === true && data.data_sales };
}
