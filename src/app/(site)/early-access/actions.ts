"use server";

import { headers } from "next/headers";
import { readAsk } from "@/lib/earlyAccess";
import { createAdmin } from "@/lib/supabase/server";

export type AskState = { error?: string; done?: boolean };

// Forms sent, per address, per hour. The site runs as one process, so memory is enough (as in report.ts).
const recent = new Map<string, number[]>();
function tooMany(key: string, limit = 5) {
  const now = Date.now();
  if (recent.size > 5000) recent.clear();
  const list = (recent.get(key) ?? []).filter((t) => now - t < 3_600_000);
  if (list.length >= limit) return true;
  recent.set(key, [...list, now]);
  return false;
}

export async function askForAccess(_: AskState, form: FormData): Promise<AskState> {
  // A field people can't see. Only automatic form fillers write in it.
  if (form.get("website")) return { done: true };
  const read = readAsk(form);
  if ("error" in read) return { error: read.error };
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const db = createAdmin();
  // Checked by the server before saving with the service role: a well-formed form, and limits on volume.
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await db.from("early_access").select("id", { count: "exact", head: true }).gte("updated_at", since);
  if (tooMany(ip) || (count ?? 0) >= 200) return { error: "A lot of people are signing up right now. Please try again in an hour." };
  const { error } = await db.from("early_access").upsert({ ...read.ask, updated_at: new Date().toISOString() }, { onConflict: "email" });
  if (error) {
    console.error("early access", error);
    return { error: "That didn't save. Please try again." };
  }
  return { done: true };
}
