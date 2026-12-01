import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ToolIntro } from "@/components/ui";
import { myTimeZone } from "@/lib/myTz";
import { currentUser } from "@/lib/supabase/server";
import { bestResume, isOld, resumeResults } from "@/lib/resumes";
import { ResumeList, UploadResume, type Resume } from "./ResumeParts";

export const metadata: Metadata = { title: "Résumés" };
export const dynamic = "force-dynamic";

export default async function Resumes() {
  const { supabase, user } = await currentUser();
  if (!user) redirect("/login?next=/app/resumes");
  const [{ data: docs }, { data: prefs }, { data: cards }, { data: moves }, { data: interviews }, { data: sent }, tz] = await Promise.all([
    supabase.from("documents").select("id, name, mime_type, size_bytes, created_at").eq("user_id", user.id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("resume_prefs").select("document_id, areas, is_default"),
    supabase.from("tracker_items").select("id, resume_id, stage, applied_at").not("resume_id", "is", null),
    supabase.from("tracker_events").select("item_id, detail").eq("kind", "stage"),
    supabase.from("interviews").select("item_id"),
    supabase.from("applications").select("resume_id").eq("candidate_id", user.id).not("resume_id", "is", null),
    myTimeZone(supabase, user.id),
  ]);
  const count = new Map<string, number>();
  for (const u of cards ?? []) if (u.resume_id) count.set(u.resume_id, (count.get(u.resume_id) ?? 0) + 1);
  const sentIds = new Set((sent ?? []).map((a) => a.resume_id));
  const pref = new Map((prefs ?? []).map((p) => [p.document_id, p]));
  // How each résumé did, from the tracker (docs/m8-resumes-and-status.md).
  const withResume = new Set((cards ?? []).map((c) => c.id));
  const stats = resumeResults(cards ?? [], (moves ?? []).filter((m) => withResume.has(m.item_id)), (interviews ?? []).map((i) => i.item_id));
  const best = bestResume(stats);
  const resumes: Resume[] = (docs ?? []).map((d) => ({
    ...d, added: new Date(d.created_at).toLocaleDateString("en-GB", { timeZone: tz, day: "numeric", month: "short", year: "numeric" }),
    used: count.get(d.id) ?? 0, sent: sentIds.has(d.id), areas: pref.get(d.id)?.areas ?? [], isDefault: pref.get(d.id)?.is_default ?? false,
    stats: stats.get(d.id) ?? { sent: 0, interviews: 0, offers: 0 }, best: best === d.id, old: isOld(d.created_at),
  }));

  if (!resumes.length) {
    return (
      <ToolIntro title="Keep every version of your résumé"
        line="Upload a PDF or Word file for each version and tag the job areas it's for. Ocelot picks the right one when you apply and shows how each one does."
        action={<UploadResume userId={user.id} />} />
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-title font-bold">Résumés</h1>
          <p className="mt-1 text-body text-muted">Tag each version with the jobs it&apos;s for. Ocelot picks it when you apply and tracks how it does.</p>
        </div>
        <UploadResume userId={user.id} />
      </div>
      <div className="mt-8"><ResumeList resumes={resumes} /></div>
    </>
  );
}
