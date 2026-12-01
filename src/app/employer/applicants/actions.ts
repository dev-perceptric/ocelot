"use server";

import { revalidatePath } from "next/cache";
import { emailStageChange } from "@/lib/email/applications";
import { isSettable } from "@/lib/hiring";
import { myOrgs } from "@/lib/org";

type Result = { ok: boolean; message?: string; moved?: number };
const UUID = /^[0-9a-f-]{36}$/;

const refresh = (id?: string) => {
  revalidatePath("/employer/applicants");
  if (id) revalidatePath(`/employer/applicants/${id}`);
};

// Moves one or more applicants. Withdrawn applications stay as they are (the database refuses them anyway).
export async function moveApplicants(ids: string[], stage: string): Promise<Result> {
  if (!isSettable(stage)) return { ok: false, message: "Choose a stage." };
  const clean = [...new Set(ids)].filter((id) => UUID.test(id)).slice(0, 200);
  if (!clean.length) return { ok: false, message: "Choose applicants first." };
  const { supabase, current } = await myOrgs();
  if (!current) return { ok: false, message: "Your session ended. Log in again." };
  const { data, error } = await supabase.from("applications").update({ hiring_stage: stage })
    .in("id", clean).eq("org_id", current.id).neq("hiring_stage", "withdrawn").neq("hiring_stage", stage).select("id");
  refresh(clean.length === 1 ? clean[0] : undefined);
  if (error) return { ok: false, message: "That didn't move. Try again." };
  try {
    await emailStageChange((data ?? []).map((a) => a.id), stage);
  } catch (e) {
    console.error("stage emails not queued", e);
  }
  return { ok: true, moved: data?.length ?? 0 };
}

export async function addNote(applicationId: string, body: string): Promise<Result> {
  const text = body.trim();
  if (!text) return { ok: false, message: "Write a note first." };
  if (text.length > 5000) return { ok: false, message: "Keep notes under 5,000 characters." };
  const { supabase, user, current } = await myOrgs();
  if (!user || !current) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.from("application_notes").insert({ application_id: applicationId, author_id: user.id, body: text });
  refresh(applicationId);
  return { ok: !error, message: "The note didn't save. Try again." };
}

export async function deleteNote(applicationId: string, noteId: string): Promise<Result> {
  const { supabase, user } = await myOrgs();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { data, error } = await supabase.from("application_notes").delete().eq("id", noteId).eq("author_id", user.id).select("id");
  refresh(applicationId);
  return { ok: !error && Boolean(data?.length), message: "That didn't delete. Try again." };
}

// ---------- Ratings and rejection notes (docs/m10-hiring.md, part 3) ----------

// One to five stars from this teammate; 0 takes their rating away. Only the company's team sees ratings.
export async function rateApplicant(applicationId: string, stars: number): Promise<Result> {
  if (!UUID.test(applicationId) || !Number.isInteger(stars) || stars < 0 || stars > 5) return { ok: false, message: "Choose 1 to 5 stars." };
  const { supabase, user, current } = await myOrgs();
  if (!user || !current) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = stars === 0
    ? await supabase.from("application_ratings").delete().eq("application_id", applicationId).eq("user_id", user.id)
    : await supabase.from("application_ratings").upsert({ application_id: applicationId, user_id: user.id, stars, updated_at: new Date().toISOString() }, { onConflict: "application_id,user_id" });
  refresh(applicationId);
  return { ok: !error, message: "That didn't save. Try again." };
}

// Not moving forward, with a note the candidate gets by email and sees on their card.
export async function rejectWithNote(applicationId: string, note: string): Promise<Result> {
  const text = note.trim();
  if (!UUID.test(applicationId)) return { ok: false, message: "That applicant wasn't found." };
  if (text.length > 3000) return { ok: false, message: "Keep the note under 3,000 characters." };
  const { supabase, current } = await myOrgs();
  if (!current) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.rpc("reject_with_note", { p_app: applicationId, p_note: text });
  refresh(applicationId);
  if (error) return { ok: false, message: /^(That|This|Keep)/.test(error.message) ? error.message : "That didn't work. Try again." };
  try {
    await emailStageChange([applicationId], "rejected", text || null);
  } catch (e) {
    console.error("rejection email not queued", e);
  }
  return { ok: true, moved: 1 };
}
