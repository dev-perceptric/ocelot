"use server";

import { runResumeCheck, type CheckOutcome } from "@/lib/resumeCheck";
import { checkDeps } from "@/lib/resumeCheckServer";
import { currentUser } from "@/lib/supabase/server";

// "Optimize my résumé for this job" (docs/m12-resume-check.md). Runs only on the server, for the signed-in person,
// on one of their own résumés and a job they can see. The model call happens here and never in the browser.
export async function checkResume(jobId: string, documentId: string): Promise<CheckOutcome> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, why: "missing", message: "Your session ended. Log in again." };
  const { data: job } = await supabase.from("jobs").select("id, title, description, status, org:orgs(name)").eq("id", jobId).maybeSingle();
  if (!job || job.status !== "published") return { ok: false, why: "missing", message: "This job isn't open anymore." };
  const company = (job.org as unknown as { name: string } | null)?.name ?? "";
  return runResumeCheck(checkDeps(supabase, user.id), user.id, documentId, { id: job.id, title: job.title, company, description: job.description });
}
