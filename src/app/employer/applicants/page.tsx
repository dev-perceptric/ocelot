import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Tabs } from "@/components/Tabs";
import { Pagination, ToolIntro, ButtonLink } from "@/components/ui";
import { HIRING_LABEL, HIRING_STAGES, isHiringStage, type HiringStage } from "@/lib/hiring";
import { myTimeZone } from "@/lib/myTz";
import { myOrgs } from "@/lib/org";
import { readSnapshot } from "@/lib/snapshot";
import Link from "next/link";
import { ApplicantBoard, ApplicantTable, JobFilter, type BoardCard, type Row } from "./ApplicantTable";

export const metadata: Metadata = { title: "Applicants" };
export const dynamic = "force-dynamic";

const PER_PAGE = 50;
const weekAgo = () => Date.now() - 7 * 86_400_000;

export default async function Applicants({ searchParams }: { searchParams: Promise<{ job?: string; tab?: string; page?: string; view?: string }> }) {
  const { supabase, user, current } = await myOrgs();
  if (!user || !current) redirect("/employer");
  const sp = await searchParams;
  const job = sp.job && /^[0-9a-f-]{36}$/.test(sp.job) ? sp.job : null;
  const tab = sp.tab && isHiringStage(sp.tab) ? sp.tab : "all";
  const page = Math.max(1, Number(sp.page) || 1);
  // For one job, the board is the default (docs/m10-hiring.md, part 3); across all jobs, the list.
  const board = Boolean(job) && sp.view !== "list";

  let list = supabase.from("applications").select("id, job_id, hiring_stage, submitted_at, snapshot, job:jobs(title)")
    .eq("org_id", current.id).order("submitted_at", { ascending: false }).range((page - 1) * PER_PAGE, page * PER_PAGE);
  let stages = supabase.from("applications").select("hiring_stage").eq("org_id", current.id);
  if (job) { list = list.eq("job_id", job); stages = stages.eq("job_id", job); }
  if (tab !== "all") list = list.eq("hiring_stage", tab);
  const [{ data: rows }, { data: all }, { data: jobs }, tz] = await Promise.all([
    list, stages,
    supabase.from("jobs").select("id, title").eq("org_id", current.id).eq("apply_method", "ocelot").not("published_at", "is", null).order("published_at", { ascending: false }),
    myTimeZone(supabase, user.id),
  ]);

  if (!job && !all?.length) {
    return <ToolIntro title="Applicants show up here" line="When people apply to your jobs on Ocelot, you'll review them, move them through your stages and keep notes with your team."
      action={<ButtonLink href="/employer/jobs">Your jobs</ButtonLink>} />;
  }

  const count = new Map<string, number>();
  for (const a of all ?? []) count.set(a.hiring_stage, (count.get(a.hiring_stage) ?? 0) + 1);
  const qs = (o: { tab?: string; page?: number }) => {
    const p = new URLSearchParams();
    if (job) p.set("job", job);
    if (job && !board) p.set("view", "list");
    if (o.tab && o.tab !== "all") p.set("tab", o.tab);
    if (o.page && o.page > 1) p.set("page", String(o.page));
    const s = p.toString();
    return `/employer/applicants${s ? `?${s}` : ""}`;
  };
  const items = [{ key: "all", label: `All ${all?.length ?? 0}` },
    ...HIRING_STAGES.filter((s) => count.get(s) || s === tab).map((s) => ({ key: s, label: `${HIRING_LABEL[s]} ${count.get(s) ?? 0}` }))];
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: tz, day: "numeric", month: "short" });
  // The board shows every applicant for the job; the list pages through them.
  const { data: boardRows } = board
    ? await supabase.from("applications").select("id, hiring_stage, submitted_at, snapshot").eq("org_id", current.id).eq("job_id", job!).order("submitted_at", { ascending: false }).limit(500)
    : { data: null };
  const ids = (board ? boardRows ?? [] : rows ?? []).map((r) => r.id);
  const { data: ratings } = ids.length ? await supabase.from("application_ratings").select("application_id, stars").in("application_id", ids) : { data: [] };
  const sum = new Map<string, number[]>();
  for (const r of ratings ?? []) sum.set(r.application_id, [...(sum.get(r.application_id) ?? []), r.stars]);
  const avg = (id: string) => { const v = sum.get(id); return v?.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const shown: Row[] = (rows ?? []).slice(0, PER_PAGE).map((r) => {
    const s = readSnapshot(r.snapshot);
    return { id: r.id, name: s.name, headline: s.headline, job: (r.job as unknown as { title: string } | null)?.title ?? s.jobTitle ?? "", stage: r.hiring_stage as HiringStage,
      applied: day(r.submitted_at), flags: s.answers.filter((a) => a.flagged).length, rating: avg(r.id) };
  });
  const since = weekAgo();
  const cards: BoardCard[] = (boardRows ?? []).filter((r) => (["new", "reviewing", "interviewing", "offer", "hired"] as string[]).includes(r.hiring_stage)).map((r) => {
    const s = readSnapshot(r.snapshot);
    return { id: r.id, name: s.name, headline: s.headline, stage: r.hiring_stage as HiringStage, applied: day(r.submitted_at), flags: s.answers.filter((a) => a.flagged).length,
      rating: avg(r.id), fresh: r.hiring_stage === "new" && new Date(r.submitted_at).getTime() > since };
  });
  const out = (boardRows ?? []).length - cards.length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title font-bold">Applicants</h1>
        <div className="w-full sm:w-72"><JobFilter jobs={jobs ?? []} value={job} /></div>
      </div>
      {job ? (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-meta">
          <span className="text-muted">View:</span>
          <Link href={`/employer/applicants?job=${job}`} aria-current={board ? "page" : undefined} className={`px-2 py-1 font-bold rounded-[var(--radius-control)] ${board ? "bg-ink text-surface" : "underline"}`}>Board</Link>
          <Link href={`/employer/applicants?job=${job}&view=list`} aria-current={!board ? "page" : undefined} className={`px-2 py-1 font-bold rounded-[var(--radius-control)] ${!board ? "bg-ink text-surface" : "underline"}`}>List</Link>
          {board ? <span className="text-muted">Drag cards between columns, or use a card&apos;s menu. On an applicant, J and K open the next and previous.</span> : null}
        </div>
      ) : null}
      {board ? (
        <div className="mt-4">
          <ApplicantBoard cards={cards} />
          {out ? <p className="mt-3 text-meta text-muted">{out === 1 ? "1 applicant is" : `${out} applicants are`} Not moving forward or Withdrawn. <Link href={`/employer/applicants?job=${job}&view=list`} className="underline">See them in the list</Link>.</p> : null}
        </div>
      ) : (
        <>
          <div className="mt-6"><Tabs items={items} current={tab} base="/employer/applicants" href={(k) => qs({ tab: k })} /></div>
          <div className="mt-6">
            {shown.length ? <ApplicantTable key={`${job}-${tab}-${page}`} rows={shown} showJob={!job} /> : <p className="text-body text-muted">No applicants here.</p>}
            <Pagination page={page} hasNext={(rows?.length ?? 0) > PER_PAGE} href={(n) => qs({ tab, page: n })} />
          </div>
        </>
      )}
    </>
  );
}
