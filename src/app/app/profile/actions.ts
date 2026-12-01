"use server";

import { revalidatePath } from "next/cache";
import { readProfile, type ProfileErrors } from "@/lib/profile";
import { isSearchStatus, OPEN_CARD_STAGES, readStatus, type SearchStatus } from "@/lib/searchStatus";
import { currentUser } from "@/lib/supabase/server";

export type ProfileState = { errors?: ProfileErrors; error?: string; savedAt?: number };

export async function saveProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const { data, errors } = readProfile(form);
  if (!data) return { errors };
  const { supabase, user } = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const { error } = await supabase.from("profiles").update(data).eq("id", user.id);
  if (error) return { error: "That didn't save. Try again." };
  revalidatePath("/app/profile");
  return { savedAt: Date.now() };
}

// ---------- Job search status (docs/m8-resumes-and-status.md, part 2) ----------

type Result = { ok: boolean; message?: string; count?: number };

const refreshAll = () => revalidatePath("/app", "layout");

export async function mySearchStatus(): Promise<SearchStatus> {
  const { supabase, user } = await currentUser();
  if (!user) return "active";
  const { data } = await supabase.from("profiles").select("search_status").eq("id", user.id).maybeSingle();
  return readStatus(data?.search_status);
}

export async function setSearchStatus(status: string): Promise<Result> {
  if (!isSearchStatus(status)) return { ok: false, message: "Choose a status from the list." };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { data, error } = await supabase.from("profiles").update({ search_status: status }).eq("id", user.id).select("id");
  refreshAll();
  return { ok: !error && Boolean(data?.length), message: "That didn't save. Try again." };
}

// After getting a job: Saved, Applied, Interviewing and Offer cards move to Archived. Each move is in the card's history.
export async function archiveOpenCards(): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { data, error } = await supabase.from("tracker_items").update({ stage: "archived" })
    .eq("user_id", user.id).in("stage", [...OPEN_CARD_STAGES]).select("id");
  refreshAll();
  return { ok: !error, count: data?.length ?? 0, message: "That didn't work. Try again." };
}
