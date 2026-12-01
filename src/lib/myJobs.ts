import "server-only";
import type { CardState } from "@/components/JobCard";
import { LIST_COLUMNS, type JobWithOrg } from "@/lib/queries";
import type { createClient } from "@/lib/supabase/server";
import { outsideMatches } from "@/lib/tracker";

type Client = Awaited<ReturnType<typeof createClient>>;

// The signed-in person's own layer over Find jobs (docs/m9-job-search.md, part 2). Search itself stays shared and
// cached; these read the person's rows (row level security keeps them theirs) and apply after.

export async function hiddenSets(supabase: Client): Promise<{ jobs: Set<string>; orgs: Set<string> }> {
  const [{ data: jobs }, { data: orgs }] = await Promise.all([
    supabase.from("hidden_jobs").select("job_id").limit(5000),
    supabase.from("hidden_companies").select("org_id").limit(500),
  ]);
  return { jobs: new Set((jobs ?? []).map((r) => r.job_id)), orgs: new Set((orgs ?? []).map((r) => r.org_id)) };
}

// Viewed jobs on this page, and jobs already in the tracker as a card from another site.
export async function pageLayer(supabase: Client, jobs: JobWithOrg[]): Promise<{ viewed: string[]; outside: Record<string, CardState> }> {
  if (!jobs.length) return { viewed: [], outside: {} };
  const [{ data: views }, { data: cards }] = await Promise.all([
    supabase.from("viewed_jobs").select("job_id").in("job_id", jobs.map((j) => j.id)),
    supabase.from("tracker_items").select("id, title, company, stage").is("job_id", null).limit(1000),
  ]);
  return {
    viewed: (views ?? []).map((v) => v.job_id),
    outside: outsideMatches(jobs.map((j) => ({ id: j.id, title: j.title, company: j.org?.name ?? "" })), cards ?? []),
  };
}

// The Saved tab: live jobs in the tracker that are still in play, newest change first.
export async function trackedJobs(supabase: Client): Promise<{ jobs: JobWithOrg[]; states: Record<string, CardState> }> {
  const { data } = await supabase.from("tracker_items").select(`id, stage, job:jobs(${LIST_COLUMNS})`)
    .not("job_id", "is", null).in("stage", ["saved", "applied", "interviewing", "offer"]).order("updated_at", { ascending: false }).limit(100);
  const rows = (data ?? []) as unknown as { id: string; stage: string; job: Omit<JobWithOrg, "description"> | null }[];
  const live = rows.filter((r) => r.job && r.job.status === "published");
  return {
    jobs: live.map((r) => ({ ...r.job!, description: "" }) as JobWithOrg),
    states: Object.fromEntries(live.map((r) => [r.job!.id, { id: r.id, stage: r.stage }])),
  };
}

// The Hidden tab.
export async function hiddenList(supabase: Client): Promise<{ jobs: { id: string; title: string; company: string; slug: string }[]; companies: { id: string; name: string }[] }> {
  const [{ data: jobs }, { data: orgs }] = await Promise.all([
    supabase.from("hidden_jobs").select("job:jobs(id, title, slug, org:orgs(name))").order("created_at", { ascending: false }).limit(200),
    supabase.from("hidden_companies").select("org:orgs(id, name)").order("created_at", { ascending: false }).limit(200),
  ]);
  type J = { id: string; title: string; slug: string; org: { name: string } | null } | null;
  type O = { id: string; name: string } | null;
  return {
    jobs: (jobs ?? []).map((r) => r.job as unknown as J).filter((j): j is NonNullable<J> => Boolean(j)).map((j) => ({ id: j.id, title: j.title, slug: j.slug, company: j.org?.name ?? "" })),
    companies: (orgs ?? []).map((r) => r.org as unknown as O).filter((o): o is NonNullable<O> => Boolean(o)),
  };
}
