import type { Metadata } from "next";
import { readFilters } from "@/lib/search";
import { currentUser } from "@/lib/supabase/server";
import { JobResults } from "../../(site)/jobs/Results";

export const metadata: Metadata = { title: "Find jobs" };
export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

// Find jobs inside the job search workspace (docs/m9-job-search.md): the same search as /jobs, with the sidebar kept
// and every link staying here. Not indexed (the workspace layout says so).
export default async function WorkspaceJobs({ searchParams }: { searchParams: SP }) {
  const params = await searchParams;
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));
  // Opened from a saved search on Home: its "new" count starts again from now (docs/m9-job-search.md, part 3).
  const search = typeof params.search === "string" && /^[0-9a-f-]{36}$/.test(params.search) ? params.search : null;
  if (search) {
    const { supabase, user } = await currentUser();
    if (user) await supabase.from("saved_searches").update({ viewed_at: new Date().toISOString() }).eq("id", search).eq("user_id", user.id);
  }
  return <JobResults filters={readFilters(params)} page={page} base="/app/jobs" heading={<h1 className="text-title font-bold">Find jobs</h1>} />;
}
