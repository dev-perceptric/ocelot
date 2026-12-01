import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { ButtonLink, Tag } from "@/components/ui";
import { applyRate, daysLeft, firstReply, firstSteps, needs, replyLabel, type JobStat, type Need, type OverviewJob } from "@/lib/hiringOverview";
import { myOrgs } from "@/lib/org";
import { myTimeZone } from "@/lib/myTz";
import { readSnapshot } from "@/lib/snapshot";
import { CreateCompany } from "./CreateCompany";

export const dynamic = "force-dynamic";

const n = (x: number) => x.toLocaleString("en-US");
const DOT: Record<Need["kind"], string> = { new: "bg-info", fix: "bg-warning", closing: "bg-warning", pay: "bg-warning", interview: "bg-progress" };
const thirtyDaysAgo = () => new Date(Date.now() - 30 * 86_400_000).toISOString();
const window24h = () => ({ from: new Date().toISOString(), to: new Date(Date.now() + 86_400_000).toISOString() });

// The hiring overview (docs/m10-hiring.md, part 1): what needs the company, its numbers, how each live job is doing,
// and for a new company, the first steps.
export default async function EmployerHome() {
  const { supabase, user, current: org, agency } = await myOrgs();

  if (!org) {
    return (
      <>
        <h1 className="text-title font-bold">Set up your company</h1>
        <div className="mt-6"><CreateCompany /></div>
        <p className="mt-10 text-body text-muted">
          {agency
            ? <>Hiring for clients? <Link href="/employer/agency" className="font-bold text-ink underline">Add a client to {agency.name}</Link>.</>
            : <>Recruiting for other companies? <Link href="/employer/agency" className="font-bold text-ink underline">Set up an agency</Link> instead.</>}
        </p>
      </>
    );
  }

  const since = thirtyDaysAgo();
  const soon = window24h();
  const [{ data: jobRows }, { data: statRows }, { data: recent }, { count: interviewing }, { data: company }, { count: members }, { data: credits }] = await Promise.all([
    supabase.from("jobs").select("id, title, status, expires_at, review_note, salary_min, salary_max, apply_method").eq("org_id", org.id).order("created_at", { ascending: false }),
    supabase.rpc("job_stats", { p_org: org.id }),
    supabase.from("applications").select("id, submitted_at").eq("org_id", org.id).gte("submitted_at", since).limit(1000),
    supabase.from("applications").select("id", { count: "exact", head: true }).eq("org_id", org.id).eq("hiring_stage", "interviewing"),
    supabase.from("orgs").select("logo_url, about, email_verified_domain").eq("id", org.id).single(),
    supabase.from("org_members").select("user_id", { count: "exact", head: true }).eq("org_id", org.id),
    supabase.from("entitlements").select("package").eq("org_id", org.id).is("job_id", null),
  ]);
  // Interviews in the next 24 hours, from invites a candidate picked (docs/m10-hiring.md, part 4).
  const [{ data: booked }, tz] = await Promise.all([
    supabase.from("interview_invites").select("chosen_slot, application:applications(id, job_id, snapshot)").eq("org_id", org.id).eq("status", "chosen")
      .gte("chosen_slot", soon.from).lt("chosen_slot", soon.to).order("chosen_slot"),
    user ? myTimeZone(supabase, user.id) : Promise.resolve("America/New_York"),
  ]);
  const jobs = (jobRows ?? []) as OverviewJob[];
  const stats = new Map((statRows ?? []).map((s) => [s.job_id, { ...s, views: Number(s.views), views_week: Number(s.views_week), applies: Number(s.applies), new_applies: Number(s.new_applies) } as JobStat]));
  const { data: moves } = recent?.length
    ? await supabase.from("application_events").select("application_id, created_at").eq("kind", "stage").in("application_id", recent.map((a) => a.id)).order("created_at")
    : { data: [] as { application_id: string; created_at: string }[] };
  const first = new Map<string, string>();
  for (const m of moves ?? []) if (!first.has(m.application_id)) first.set(m.application_id, m.created_at);

  const live = jobs.filter((j) => j.status === "published");
  const newApplicants = [...stats.values()].reduce((a, s) => a + s.new_applies, 0);
  const allApplicants = [...stats.values()].reduce((a, s) => a + s.applies, 0);
  const closing = live.filter((j) => (daysLeft(j.expires_at) ?? 99) <= 7).length;
  const interviewsSoon: Need[] = (booked ?? []).flatMap((b) => {
    const a = b.application as unknown as { id: string; job_id: string; snapshot: unknown } | null;
    if (!a || !b.chosen_slot) return [];
    const at = new Date(b.chosen_slot).toLocaleString("en-GB", { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit" });
    return [{ kind: "interview" as const, jobId: a.job_id, strong: `Interview ${at}`, text: ` with ${readSnapshot(a.snapshot).name}`, href: `/employer/applicants/${a.id}` }];
  });
  const todo = [...interviewsSoon, ...needs(jobs, stats)];
  const steps = firstSteps({ logo: Boolean(company?.logo_url), about: Boolean(company?.about?.trim()), emailVerified: Boolean(company?.email_verified_domain), jobs: jobs.length, members: members ?? 1 });
  const free = (credits ?? []).filter((c) => c.package === "founding").length;
  const maxViews = Math.max(1, ...live.map((j) => stats.get(j.id)?.views ?? 0));

  const stepsCard = (
    <section className="border border-border bg-surface rounded-[var(--radius-card)]">
      <h2 className="px-5 pt-4 text-card font-bold">{jobs.length ? "Finish setting up" : "Four steps to your first applicant"}</h2>
      <ul className="mt-2">
        {steps.map((s) => (
          <li key={s.key} className="flex items-start gap-3 border-t border-border px-5 py-3 first:border-t-0">
            <span aria-hidden className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border-2 ${s.done ? "border-ink bg-ink text-surface" : "border-input-border"}`}>{s.done ? <Check size={14} strokeWidth={2.5} /> : null}</span>
            <span className="min-w-0 flex-1"><span className="block font-bold">{s.title}</span><span className="text-meta text-muted">{s.line}</span></span>
            {s.done ? <Tag tone="success">Done</Tag> : <ButtonLink href={s.href} variant={s.key === "job" ? "primary" : "outline"} className="min-h-10 px-3 text-meta">{s.key === "job" ? "Post a job" : "Start"}</ButtonLink>}
          </li>
        ))}
      </ul>
      {free ? <p className="border-t border-border px-5 py-3 text-meta text-muted">You have {free === 1 ? "1 free founding listing" : `${free} free founding listings`}.</p> : null}
    </section>
  );

  if (!jobs.length) {
    return (
      <>
        <h1 className="text-title font-bold">Welcome to Ocelot, {org.name}</h1>
        <p className="mt-1 text-body text-muted">{steps.filter((s) => s.done).length} of 4 done.</p>
        <div className="mt-6 max-w-[720px]">{stepsCard}</div>
      </>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-title font-bold">{org.name}</h1>
          <p className="mt-1 text-body text-muted">
            {org.agency ? `Managed by ${org.agency.name}. ` : ""}{live.length === 1 ? "1 live job" : `${live.length} live jobs`}, {newApplicants === 1 ? "1 new applicant" : `${n(newApplicants)} new applicants`} waiting.
          </p>
        </div>
        <ButtonLink href="/employer/jobs/new"><Plus size={18} strokeWidth={2} aria-hidden />Post a job</ButtonLink>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Live jobs", n(live.length), closing ? `${closing} closing this week` : "None closing this week"],
          ["New applicants", n(newApplicants), `${n(allApplicants)} in all`],
          ["Interviewing", n(interviewing ?? 0), "Across all jobs"],
          ["First reply", replyLabel(firstReply(recent ?? [], first)), "Average, last 30 days"],
        ].map(([label, value, line]) => (
          <div key={label} className="border border-border bg-surface p-4 rounded-[var(--radius-card)]">
            <dt className="text-meta text-muted">{label}</dt>
            <dd className="mt-1 text-title font-bold tabular-nums">{value}</dd>
            <dd className="text-meta text-muted">{line}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="border border-border bg-surface rounded-[var(--radius-card)]">
          <div className="flex items-center justify-between px-5 pt-4"><h2 className="text-card font-bold">Needs you</h2><span className="text-meta text-muted">{todo.length ? `${todo.length} ${todo.length === 1 ? "thing" : "things"}` : ""}</span></div>
          {todo.length ? (
            <ul className="mt-2">
              {todo.map((t) => (
                <li key={`${t.kind}-${t.jobId}-${t.href ?? ""}`} className="flex items-center gap-3 border-t border-border px-5 py-3 first:border-t-0">
                  <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${DOT[t.kind]}`} />
                  <span className="min-w-0 flex-1"><strong>{t.strong}</strong>{t.text}</span>
                  <ButtonLink href={t.href ?? (t.kind === "new" ? `/employer/applicants?job=${t.jobId}&tab=new` : `/employer/jobs/${t.jobId}`)} variant="outline" className="min-h-10 shrink-0 px-3 text-meta">
                    {t.kind === "new" ? "Review" : t.kind === "fix" ? "Fix" : t.kind === "pay" ? "Add pay" : "Open"}
                  </ButtonLink>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 pb-5 pt-2 text-body text-muted">All caught up.</p>}
        </section>

        <div className="flex flex-col gap-6">
          <section className="border border-border bg-surface rounded-[var(--radius-card)]">
            <div className="px-5 pt-4">
              <h2 className="text-card font-bold">How your jobs are doing</h2>
              <p className="mt-1 text-meta text-muted">Views and applies since each job went live. Views are counted with no names, so you never see who looked.</p>
            </div>
            {live.length ? (
              <ul className="px-5 pb-3">
                {live.map((j) => {
                  const s = stats.get(j.id), views = s?.views ?? 0, applies = s?.applies ?? 0, rate = applyRate(s);
                  return (
                    <li key={j.id} className="border-t border-border py-3 first:border-t-0">
                      <Link href={`/employer/jobs/${j.id}`} className="font-bold hover:underline">{j.title}</Link>
                      <div className="mt-2 grid grid-cols-[64px_minmax(0,1fr)_max-content] items-center gap-x-3 gap-y-1.5 text-meta">
                        <span>Views</span><span className="h-2.5 overflow-hidden bg-canvas rounded-full"><span className="block h-full bg-ink/45" style={{ width: `${(views / maxViews) * 100}%` }} /></span><span className="text-right font-bold tabular-nums">{n(views)}</span>
                        <span>Applies</span><span className="h-2.5 overflow-hidden bg-canvas rounded-full"><span className="block h-full bg-ink" style={{ width: `${Math.max(applies ? 1 : 0, (applies / maxViews) * 100)}%` }} /></span><span className="text-right font-bold tabular-nums">{n(applies)}</span>
                      </div>
                      <p className="mt-1 text-meta text-muted">{rate ? `${rate} applies per 100 views` : `${n(s?.views_week ?? 0)} views this week`}</p>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="px-5 pb-5 pt-2 text-body text-muted">No live jobs right now.</p>}
          </section>
          {steps.some((s) => !s.done) ? stepsCard : null}
        </div>
      </div>
    </>
  );
}
