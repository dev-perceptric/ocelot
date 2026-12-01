import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { ResumeChoice } from "@/lib/resumes";

// The signed-in person's résumés (not deleted), newest first, with the job areas they're tagged for and which one
// is the default. Row level security keeps both tables to their owner.
export async function myResumes(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<ResumeChoice[]> {
  const { data } = await supabase.from("documents").select("id, name, created_at, prefs:resume_prefs(areas, is_default)")
    .eq("user_id", userId).is("deleted_at", null).order("created_at", { ascending: false });
  return (data ?? []).map((d) => {
    const p = (Array.isArray(d.prefs) ? d.prefs[0] : d.prefs) as { areas: string[]; is_default: boolean } | null | undefined;
    return { id: d.id, name: d.name, created_at: d.created_at, areas: p?.areas ?? [], isDefault: p?.is_default ?? false };
  });
}
