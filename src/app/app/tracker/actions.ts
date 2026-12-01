"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/supabase/server";
import { DEFAULT_TZ, validTimeZone } from "@/lib/profile";
import { zonedToUtc } from "@/lib/when";
import { emailInterviewPicked } from "@/lib/email/applications";
import { cleanContacts, isStage, readCard, type CardErrors, type Stage } from "@/lib/tracker";

type Result = { ok: boolean; message?: string; id?: string };
export type CardState = { errors?: CardErrors; error?: string; savedAt?: number };

const refresh = (id?: string) => {
  revalidatePath("/app");
  revalidatePath("/app/tracker");
  revalidatePath("/app/resumes");
  if (id) revalidatePath(`/app/tracker/${id}`);
};
const say = (e: { message: string } | null, fallback: string) =>
  e && /^[A-Z][^\n]{8,160}$/.test(e.message) && !/violates|permission|relation|column|syntax/i.test(e.message) ? e.message : fallback;

export async function createCard(_: CardState, form: FormData): Promise<CardState> {
  const { data, errors } = readCard(form);
  if (!data) return { errors };
  const { supabase, user } = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  const { data: row, error } = await supabase.from("tracker_items").insert({ ...data, user_id: user.id }).select("id").single();
  if (error || !row) return { error: say(error, "The job didn't save. Try again.") };
  refresh();
  redirect(`/app/tracker/${row.id}`);
}

export async function updateCard(_: CardState, form: FormData): Promise<CardState> {
  const id = String(form.get("id") ?? "");
  const { data, errors } = readCard(form);
  if (!data) return { errors };
  const { supabase, user } = await currentUser();
  if (!user) return { error: "Your session ended. Log in again." };
  // Notes and stage have their own controls on the card page; this saves the details.
  const { title, company, url, location, salary } = data;
  const { error } = await supabase.from("tracker_items").update({ title, company, url, location, salary }).eq("id", id).eq("user_id", user.id);
  if (error) return { error: say(error, "That didn't save. Try again.") };
  refresh(id);
  return { savedAt: Date.now() };
}

export async function setStage(id: string, stage: Stage, position?: number): Promise<Result> {
  if (!isStage(stage)) return { ok: false };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const patch: { stage: Stage; position?: number } = { stage };
  if (typeof position === "number" && Number.isFinite(position)) patch.position = position;
  const { data, error } = await supabase.from("tracker_items").update(patch).eq("id", id).eq("user_id", user.id).select("id");
  refresh(id);
  return { ok: !error && Boolean(data?.length), message: say(error, "That didn't move. Try again.") };
}

export async function saveNotes(id: string, notes: string): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  if (notes.length > 20000) return { ok: false, message: "Keep notes under 20,000 characters." };
  const { error } = await supabase.from("tracker_items").update({ notes }).eq("id", id).eq("user_id", user.id);
  if (!error) await supabase.from("tracker_events").insert({ item_id: id, user_id: user.id, kind: "notes", detail: {} });
  return { ok: !error };
}

export async function saveContacts(id: string, contacts: unknown): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.from("tracker_items").update({ contacts: cleanContacts(contacts) }).eq("id", id).eq("user_id", user.id);
  refresh(id);
  return { ok: !error };
}

export async function deleteCard(id: string): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false };
  const { error } = await supabase.from("tracker_items").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { ok: false, message: "That didn't delete. Try again." };
  refresh();
  redirect("/app/tracker");
}

// From a job page.
export async function saveJob(jobId: string): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Log in to save jobs." };
  const { data, error } = await supabase.rpc("save_job", { p_job: jobId });
  refresh();
  return { ok: !error, id: data ?? undefined, message: say(error, "That didn't save. Try again.") };
}

// resumeId: the résumé the person says they sent, so it shows on the card and counts in that résumé's results.
export async function markApplied(jobId: string, resumeId?: string | null): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Log in to track this job." };
  const { data, error } = await supabase.rpc("mark_applied", resumeId ? { p_job: jobId, p_resume: resumeId } : { p_job: jobId });
  refresh();
  return { ok: !error, id: data ?? undefined, message: say(error, "That didn't save. Try again.") };
}

// Withdraws an application sent through Ocelot. The company sees Withdrawn; the card moves to Withdrawn.
export async function withdrawApplication(cardId: string, applicationId: string): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.rpc("withdraw_application", { p_id: applicationId });
  refresh(cardId);
  return { ok: !error, message: say(error, "That didn't work. Try again.") };
}

// "Remind me to apply", offered right after saving a job (docs/m9-job-search.md, part 3): a task on the card for
// tomorrow at 9:00 in the person's time zone. Task reminders email it that morning.
export async function addApplyReminder(cardId: string): Promise<Result> {
  if (!/^[0-9a-f-]{36}$/.test(cardId)) return { ok: false };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const [{ data: card }, { data: profile }] = await Promise.all([
    supabase.from("tracker_items").select("id, title, company").eq("id", cardId).maybeSingle(),
    supabase.from("profiles").select("time_zone").eq("id", user.id).single(),
  ]);
  if (!card) return { ok: false, message: "That didn't save. Try again." };
  const tz = profile?.time_zone && validTimeZone(profile.time_zone) ? profile.time_zone : DEFAULT_TZ;
  const tomorrow = new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: tz });
  const title = `Apply: ${card.title}${card.company ? ` at ${card.company}` : ""}`.slice(0, 200);
  const { error } = await supabase.from("tasks").insert({ user_id: user.id, item_id: card.id, title, due_at: zonedToUtc(tomorrow, "09:00", tz).toISOString() });
  refresh(card.id);
  revalidatePath("/app/tasks");
  return { ok: !error, message: "That didn't save. Try again." };
}

// Picks one of the times a company offered (docs/m10-hiring.md, part 4). The interview goes on this card and the
// company's team is told.
export async function chooseInterviewSlot(cardId: string, inviteId: string, slot: string): Promise<Result> {
  if (!/^[0-9a-f-]{36}$/.test(inviteId) || Number.isNaN(Date.parse(slot))) return { ok: false, message: "Choose one of the times offered." };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.rpc("choose_interview_slot", { p_invite: inviteId, p_slot: slot });
  refresh(cardId);
  revalidatePath("/app/tasks");
  if (error) return { ok: false, message: /^(That|This|Choose)/.test(error.message) ? error.message : "That didn't save. Try again." };
  try {
    await emailInterviewPicked(inviteId);
  } catch (e) {
    console.error("interview picked email not queued", e);
  }
  return { ok: true };
}
