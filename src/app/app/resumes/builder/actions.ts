"use server";

import { revalidatePath } from "next/cache";
import { cleanResume, notReady, type Template } from "@/lib/resumeBuilder";
import { resumeFonts } from "@/lib/resumeFonts";
import { resumePdf } from "@/lib/resumePdf";
import { PDF, RESUME_MAX } from "@/lib/resumes";
import { guessResumeAreas, resumeText } from "@/lib/resumeText";
import { createAdmin, currentUser } from "@/lib/supabase/server";

type SaveResult = { ok: boolean; id?: string; message?: string };
type PdfResult = { ok: boolean; message?: string; documentId?: string; how?: "new" | "updated" | "new-version"; missing?: string[] };

const NAME_MAX = 120;
const SESSION_ENDED = "Your session ended. Log in again.";
const SAVE_FAILED = "That didn't save. Try again.";

const cleanTemplate = (t: unknown): Template => (t === "modern" ? "modern" : "classic");
const cleanName = (n: unknown) => (typeof n === "string" ? n.trim().slice(0, NAME_MAX) : "") || "My résumé";

// Saves the form. Runs as the person, so row level security keeps it to their own drafts.
export async function saveBuild(id: string | null, input: { name: string; template: string; data: unknown }): Promise<SaveResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: SESSION_ENDED };
  const row = { name: cleanName(input.name), template: cleanTemplate(input.template), data: cleanResume(input.data) };
  if (id) {
    const { data, error } = await supabase.from("resume_builds").update(row).eq("id", id).eq("user_id", user.id).select("id");
    return { ok: !error && Boolean(data?.length), id, message: SAVE_FAILED };
  }
  const { data, error } = await supabase.from("resume_builds").insert({ ...row, user_id: user.id }).select("id").single();
  if (error || !data) return { ok: false, message: error?.message.includes("limit") ? "You have 10 résumés in the builder. Delete one first." : SAVE_FAILED };
  revalidatePath("/app/resumes");
  return { ok: true, id: data.id };
}

// Deletes a draft. A PDF it already saved stays in the person's résumés.
export async function deleteBuild(id: string): Promise<SaveResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: SESSION_ENDED };
  const { data, error } = await supabase.from("resume_builds").delete().eq("id", id).eq("user_id", user.id).select("id");
  revalidatePath("/app/resumes");
  return { ok: !error && Boolean(data?.length), message: "That didn't delete. Try again." };
}

// Makes the PDF and puts it with the person's résumés, exactly like an upload: same private bucket, same documents
// row, so picking, job areas, results and applying all work with it.
// - First time: a new résumé, tagged with job areas read from its text.
// - Again: the same résumé gets the new file, keeping its name, job areas and results. Its added date moves to
//   today, since the file is new.
// - Again, after it went out with an application: companies keep the copy they got, so this saves a new résumé
//   and moves the job areas (and default) over to it.
export async function saveBuildPdf(id: string): Promise<PdfResult> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: SESSION_ENDED };
  const { data: build } = await supabase.from("resume_builds").select("id, name, template, data, document_id").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!build) return { ok: false, message: "That résumé isn't available." };
  const data = cleanResume(build.data);
  const why = notReady(data);
  if (why) return { ok: false, message: why };

  const made = await resumePdf(data, cleanTemplate(build.template), await resumeFonts());
  if (made.bytes.length > RESUME_MAX) return { ok: false, message: "This résumé is too long to save. Shorten it and try again." };

  const store = supabase.storage.from("resumes");
  const path = `${user.id}/${crypto.randomUUID()}.pdf`;
  const { error: upErr } = await store.upload(path, made.bytes, { contentType: PDF });
  if (upErr) return { ok: false, message: SAVE_FAILED };

  const admin = createAdmin();
  const { data: old } = build.document_id
    ? await supabase.from("documents").select("id, name, storage_path").eq("id", build.document_id).eq("user_id", user.id).is("deleted_at", null).maybeSingle()
    : { data: null };
  const { count: sent } = old
    ? await supabase.from("applications").select("id", { count: "exact", head: true }).eq("candidate_id", user.id).eq("resume_id", old.id)
    : { count: 0 };

  // Same résumé, new file. The server checked above that it's this person's own résumé.
  if (old && !sent) {
    const { error } = await admin.from("documents").update({ storage_path: path, size_bytes: made.bytes.length, mime_type: PDF, created_at: new Date().toISOString() }).eq("id", old.id).eq("user_id", user.id);
    if (error) { await store.remove([path]); return { ok: false, message: SAVE_FAILED }; }
    await store.remove([old.storage_path]);
    await admin.from("resume_builds").update({ saved_at: new Date().toISOString() }).eq("id", build.id).eq("user_id", user.id);
    revalidateResumes();
    return { ok: true, documentId: old.id, how: "updated", missing: made.missing };
  }

  const { data: doc, error } = await admin.from("documents").insert({
    user_id: user.id, name: old?.name ?? build.name, storage_path: path, mime_type: PDF, size_bytes: made.bytes.length,
  }).select("id").single();
  if (error || !doc) {
    await store.remove([path]);
    return { ok: false, message: error?.message.includes("limit") ? "You have 20 résumés. Delete one you don't use first." : SAVE_FAILED };
  }
  await admin.from("resume_builds").update({ document_id: doc.id, saved_at: new Date().toISOString() }).eq("id", build.id).eq("user_id", user.id);

  if (old) {
    const { data: pref } = await supabase.from("resume_prefs").select("areas, is_default").eq("document_id", old.id).maybeSingle();
    if (pref?.areas.length) await supabase.from("resume_prefs").insert({ document_id: doc.id, user_id: user.id, areas: pref.areas });
    if (pref?.is_default) await supabase.rpc("set_default_resume", { p_doc: doc.id });
  } else {
    const areas = guessResumeAreas(resumeText(made.bytes, PDF), build.name);
    if (areas.length) await supabase.from("resume_prefs").insert({ document_id: doc.id, user_id: user.id, areas });
  }
  revalidateResumes();
  return { ok: true, documentId: doc.id, how: old ? "new-version" : "new", missing: made.missing };
}

function revalidateResumes() {
  revalidatePath("/app/resumes");
  revalidatePath("/app/tracker", "layout");
}
