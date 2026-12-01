"use server";

import { revalidatePath } from "next/cache";
import { myResumes } from "@/lib/myResumes";
import { RESUME_MAX, isArea, isResumePath, pickReason, pickResume, resumeName, sniffResume } from "@/lib/resumes";
import { guessResumeAreas, resumeText } from "@/lib/resumeText";
import { createAdmin, currentUser } from "@/lib/supabase/server";

type Result = { ok: boolean; message?: string; areas?: string[] };

const refresh = () => {
  revalidatePath("/app/resumes");
  revalidatePath("/app/tracker", "layout");
};

// The browser uploads into the person's own folder; this reads the file's first bytes before it counts.
// A renamed or broken file is removed. The row is added with the service role after checking who is
// asking, since people can't add résumé rows themselves. Its words are read to suggest the job areas it's for
// (docs/m8-resumes-and-status.md); the person can change them.
export async function addResume(path: string, fileName: string): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  if (!isResumePath(path, user.id)) return { ok: false, message: "That file didn't upload. Try again." };
  const store = supabase.storage.from("resumes");
  const { data: file } = await store.download(path);
  if (!file) return { ok: false, message: "That file didn't upload. Try again." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffResume(bytes);
  const refuse = async (message: string) => { await store.remove([path]); return { ok: false, message }; };
  if (!type) return refuse("That file isn't a real PDF or Word file. Save it again as PDF or .docx and upload it.");
  if (bytes.length > RESUME_MAX) return refuse("Choose a file under 5 MB.");
  const { data: doc, error } = await createAdmin().from("documents").insert({
    user_id: user.id, name: resumeName(fileName), storage_path: path, mime_type: type, size_bytes: bytes.length,
  }).select("id").single();
  if (error || !doc) return refuse(error && /limit/.test(error.message) ? error.message : "That file didn't upload. Try again.");
  const areas = guessResumeAreas(resumeText(bytes, type), fileName);
  if (areas.length) await supabase.from("resume_prefs").insert({ document_id: doc.id, user_id: user.id, areas });
  refresh();
  return { ok: true, areas };
}

// The job areas a résumé is for. Ocelot picks it for jobs in those areas.
export async function setResumeAreas(id: string, areas: string[]): Promise<Result> {
  const clean = [...new Set(areas)].filter(isArea);
  if (clean.length !== areas.length || clean.length > 10) return { ok: false, message: "Choose job areas from the list." };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.from("resume_prefs").upsert({ document_id: id, user_id: user.id, areas: clean }, { onConflict: "document_id" });
  refresh();
  return { ok: !error, areas: clean, message: "That didn't save. Try again." };
}

// The résumé Ocelot uses when none is tagged for a job's area.
export async function setDefaultResume(id: string): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.rpc("set_default_resume", { p_doc: id });
  refresh();
  return { ok: !error, message: "That didn't save. Try again." };
}

// For "Did you apply?" on a job page: the person's résumés and the one Ocelot would pick for this job.
export async function resumesForJob(jobId: string): Promise<{ resumes: { id: string; name: string }[]; pick: string | null; reason: string | null }> {
  const { supabase, user } = await currentUser();
  if (!user) return { resumes: [], pick: null, reason: null };
  const [list, { data: job }] = await Promise.all([
    myResumes(supabase, user.id),
    supabase.from("jobs").select("category").eq("id", jobId).maybeSingle(),
  ]);
  const pick = pickResume(list, job?.category ?? null);
  return { resumes: list.map((r) => ({ id: r.id, name: r.name })), pick: pick?.id ?? null, reason: pick ? pickReason(pick) : null };
}

export async function renameResume(id: string, name: string): Promise<Result> {
  const clean = name.trim();
  if (!clean) return { ok: false, message: "Add a name." };
  if (clean.length > 120) return { ok: false, message: "Keep the name under 120 characters." };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { data, error } = await supabase.from("documents").update({ name: clean }).eq("id", id).eq("user_id", user.id).select("id");
  refresh();
  return { ok: !error && Boolean(data?.length), message: "That didn't save. Try again." };
}

export async function deleteResume(id: string): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const fail = { ok: false, message: "That didn't delete. Try again." };
  const { data: doc } = await supabase.from("documents").select("storage_path").eq("id", id).eq("user_id", user.id).is("deleted_at", null).maybeSingle();
  if (!doc) return fail;
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("user_id", user.id);
  if (error) return fail;
  // A résumé sent with an application is only hidden (the database keeps it for the company), so its file stays.
  const { data: kept } = await supabase.from("documents").select("id").eq("id", id).maybeSingle();
  if (!kept) await supabase.storage.from("resumes").remove([doc.storage_path]);
  refresh();
  return { ok: true };
}

// Which résumé went with a job, on its tracker card. The database checks the résumé is the person's own.
export async function setCardResume(itemId: string, resumeId: string | null): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { data, error } = await supabase.from("tracker_items").update({ resume_id: resumeId || null }).eq("id", itemId).eq("user_id", user.id).select("id");
  revalidatePath(`/app/tracker/${itemId}`);
  return { ok: !error && Boolean(data?.length), message: "That didn't save. Try again." };
}
