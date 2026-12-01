"use server";

import type { Job, Org } from "@/lib/jobs";
import { myTimeZone } from "@/lib/myTz";
import { DEFAULT_TZ } from "@/lib/profile";
import { cardStates, getJob, relatedJobs, searchJobs, type JobWithOrg } from "@/lib/queries";
import { formatSalary } from "@/lib/jobs";
import { countView } from "@/lib/jobViews";
import type { CardState } from "@/components/JobCard";
import { revalidatePath, unstable_cache } from "next/cache";
import { createVisitor, currentUser } from "@/lib/supabase/server";
import { supabaseReady } from "@/lib/env";
import type { Stage } from "@/lib/tracker";

export type PanelJob = {
  job: Job;
  org: Pick<Org, "name" | "slug" | "logo_url" | "business_verified_at" | "email_verified_domain">;
  questions: string[];
  signedIn: boolean;
  card: { id: string; stage: Stage } | null;
  applied: { day: string; cardId: string | null } | null;
  orgId: string;
  following: boolean; // the person follows this company
  similar: { slug: string; title: string; company: string; salary: string | null }[]; // the same role at other companies
};

// One job for the panel beside the Find jobs list: the same data the job page loads, including the person's own
// tracker card and application, so Save and Apply behave the same in both places.
export async function jobPanel(slug: string): Promise<PanelJob | null> {
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,200}$/.test(slug)) return null;
  const job = await getJob(slug);
  if (!job) return null;
  const { supabase, user } = await currentUser();
  const [[{ data: card }, { data: sent }, { data: follow }], related] = await Promise.all([
    user ? Promise.all([
      supabase.from("tracker_items").select("id, stage, application_id").eq("job_id", job.id).order("created_at").limit(1).maybeSingle(),
      supabase.from("applications").select("id, submitted_at").eq("job_id", job.id).eq("candidate_id", user.id).maybeSingle(),
      supabase.from("company_follows").select("org_id").eq("org_id", job.org_id).maybeSingle(),
    ]) : Promise.resolve([{ data: null }, { data: null }, { data: null }] as const),
    job.status === "published" ? relatedJobs(job) : Promise.resolve({ company: [], similar: [] }),
  ]);
  // Opening a job adds to its view count for the company (no names), and for a signed-in person marks it viewed.
  if (job.status === "published") await countView(job.id);
  if (user) await supabase.from("viewed_jobs").upsert({ user_id: user.id, job_id: job.id, viewed_at: new Date().toISOString() }, { onConflict: "user_id,job_id" });
  const tz = user && sent ? await myTimeZone(supabase, user.id) : DEFAULT_TZ;
  const { org, questions, ...rest } = job;
  return {
    job: rest as Job,
    org: { name: org.name, slug: org.slug, logo_url: org.logo_url, business_verified_at: org.business_verified_at, email_verified_domain: org.email_verified_domain },
    questions,
    signedIn: Boolean(user),
    card: card ? { id: card.id, stage: card.stage as Stage } : null,
    orgId: job.org_id,
    following: Boolean(follow),
    similar: related.similar.filter((j) => j.org_id !== job.org_id).slice(0, 3)
      .map((j) => ({ slug: j.slug, title: j.title, company: j.org?.name ?? "", salary: formatSalary(j) })),
    applied: sent ? {
      day: new Date(sent.submitted_at).toLocaleDateString("en-GB", { timeZone: tz, day: "numeric", month: "short" }),
      cardId: card?.application_id === sent.id ? card.id : null,
    } : null,
  };
}

export type Suggestion = { kind: "title" | "company"; label: string; slug: string | null; jobs: number };

// What the search box suggests while someone types: job titles and companies with live jobs (search_suggestions,
// 035_jobs_ui.sql).
const cachedSuggest = unstable_cache(async (text: string): Promise<Suggestion[]> => {
  const { data, error } = await createVisitor().rpc("search_suggestions", { p_q: text });
  if (error) throw new Error(`suggest: ${error.message}`);
  return (data ?? []).map((s) => ({ kind: s.kind === "company" ? "company" : "title", label: s.label, slug: s.slug, jobs: Number(s.jobs) }));
}, ["search-suggestions-v1"], { revalidate: 600 });

export async function suggest(q: string): Promise<Suggestion[]> {
  const text = typeof q === "string" ? q.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80) : "";
  if (text.length < 2 || !supabaseReady) return [];
  try {
    return await cachedSuggest(text);
  } catch (e) {
    console.error(e);
    return [];
  }
}

// The next page of the home page's endless job list (every live job, in the Find jobs order), with the person's own
// tracker states for those jobs.
export async function moreJobs(page: number): Promise<{ jobs: JobWithOrg[]; states: Record<string, CardState> }> {
  if (!Number.isInteger(page) || page < 2 || page > 1000) return { jobs: [], states: {} };
  const { jobs } = await searchJobs({}, page);
  return { jobs, states: await cardStates(jobs.map((j) => j.id)) };
}

// ---------- Hiding and viewed jobs (docs/m9-job-search.md, part 2) ----------

type Result = { ok: boolean; message?: string };
const uuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f-]{36}$/.test(s);

async function own(run: (db: Awaited<ReturnType<typeof currentUser>>["supabase"], userId: string) => PromiseLike<{ error: unknown }>, id: unknown): Promise<Result> {
  if (!uuid(id)) return { ok: false, message: "That didn't work. Try again." };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Log in to hide jobs." };
  const { error } = await run(supabase, user.id);
  if (error) return { ok: false, message: "That didn't work. Try again." };
  revalidatePath("/app/jobs");
  return { ok: true };
}

export async function hideJob(jobId: string): Promise<Result> {
  return own((db, me) => db.from("hidden_jobs").upsert({ user_id: me, job_id: jobId }, { onConflict: "user_id,job_id", ignoreDuplicates: true }), jobId);
}
export async function unhideJob(jobId: string): Promise<Result> {
  return own((db, me) => db.from("hidden_jobs").delete().eq("user_id", me).eq("job_id", jobId), jobId);
}
export async function hideCompany(orgId: string): Promise<Result> {
  return own((db, me) => db.from("hidden_companies").upsert({ user_id: me, org_id: orgId }, { onConflict: "user_id,org_id", ignoreDuplicates: true }), orgId);
}
export async function unhideCompany(orgId: string): Promise<Result> {
  return own((db, me) => db.from("hidden_companies").delete().eq("user_id", me).eq("org_id", orgId), orgId);
}

// ---------- Following companies (docs/m9-job-search.md, part 3) ----------

export async function followCompany(orgId: string): Promise<Result> {
  const r = await own((db, me) => db.from("company_follows").upsert({ user_id: me, org_id: orgId }, { onConflict: "user_id,org_id", ignoreDuplicates: true }), orgId);
  revalidatePath("/app");
  return r;
}
export async function unfollowCompany(orgId: string): Promise<Result> {
  const r = await own((db, me) => db.from("company_follows").delete().eq("user_id", me).eq("org_id", orgId), orgId);
  revalidatePath("/app");
  return r;
}
