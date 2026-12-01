import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Tag } from "@/components/ui";
import { HIRING_LABEL, HIRING_TONE, type HiringStage } from "@/lib/hiring";
import { formatSalary, type Job } from "@/lib/jobs";
import { myTimeZone } from "@/lib/myTz";
import { myOrgs } from "@/lib/org";
import { docxText } from "@/lib/resumeText";
import { readSnapshot } from "@/lib/snapshot";
import { createAdmin } from "@/lib/supabase/server";
import { HiringNotes, InviteToInterview, KeyNav, Rating, RejectWithNote, StageSelect, type Invite } from "./Parts";

export const metadata: Metadata = { title: "Applicant" };
export const dynamic = "force-dynamic";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// One applicant (docs/m10-hiring.md, part 3): the résumé on the page, how they fit, the team's ratings and notes,
// moving them along or not moving forward with a note, and the next or previous applicant for the same job.
export default async function Applicant({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user, current } = await myOrgs();
  if (!user || !current) redirect("/employer");
  const { data: app } = await supabase.from("applications")
    .select("*, job:jobs(id, title, slug, salary_min, salary_max, salary_currency, salary_period)").eq("id", id).eq("org_id", current.id).maybeSingle();
  if (!app) notFound();
  const [{ data: notes }, { data: events }, { data: team }, { data: doc }, { data: ratings }, { data: siblings }, tz, { data: liveInvite }] = await Promise.all([
    supabase.from("application_notes").select("id, author_id, body, created_at").eq("application_id", id).order("created_at"),
    supabase.from("application_events").select("kind, to_stage, actor_id, created_at, message").eq("application_id", id).order("created_at", { ascending: false }),
    supabase.rpc("team_members", { p_org: current.id }),
    app.resume_id ? supabase.from("documents").select("name, storage_path, mime_type").eq("id", app.resume_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("application_ratings").select("user_id, stars").eq("application_id", id),
    supabase.from("applications").select("id").eq("org_id", current.id).eq("job_id", app.job_id).order("submitted_at", { ascending: false }).limit(500),
    myTimeZone(supabase, user.id),
    supabase.from("interview_invites").select("id, status, slots, chosen_slot, minutes").eq("application_id", id).in("status", ["open", "chosen"]).maybeSingle(),
  ]);
  // A Word résumé can't be shown by the browser, so its text is shown instead. The row rules above already
  // checked this person may see it; only then does the server fetch the file.
  let wordText: string | null = null;
  if (doc?.mime_type === DOCX) {
    const { data: file } = await createAdmin().storage.from("resumes").download(doc.storage_path);
    if (file) wordText = docxText(new Uint8Array(await file.arrayBuffer())).trim() || null;
  }

  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const s = readSnapshot(app.snapshot);
  const job = app.job as unknown as (Pick<Job, "id" | "title" | "slug" | "salary_min" | "salary_max" | "salary_currency" | "salary_period">) | null;
  const stage = app.hiring_stage as HiringStage;
  const names = new Map((team ?? []).map((m) => [m.user_id, m.full_name || m.email]));
  const who = (uid: string | null) => (uid === app.candidate_id ? s.name : uid ? names.get(uid) ?? "Former teammate" : "");
  const order = (siblings ?? []).map((x) => x.id);
  const at = order.indexOf(app.id);
  const prev = at > 0 ? order[at - 1] : null, next = at >= 0 && at < order.length - 1 ? order[at + 1] : null;
  const mine = (ratings ?? []).find((r) => r.user_id === user.id)?.stars ?? 0;
  const avg = ratings?.length ? ratings.reduce((a, r) => a + r.stars, 0) / ratings.length : null;
  const flags = s.answers.filter((a) => a.flagged);
  const jobPay = job ? formatSalary(job as Job) : null;
  const first = s.name.split(" ")[0] || s.name;
  const slot = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const invite: Invite | null = liveInvite ? { id: liveInvite.id, status: liveInvite.status as Invite["status"], times: liveInvite.slots.map(slot), chosen: liveInvite.chosen_slot ? slot(liveInvite.chosen_slot) : null, minutes: liveInvite.minutes } : null;

  return (
    <div className="flex flex-col gap-6">
      <KeyNav prev={prev} next={next} />
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={job ? `/employer/applicants?job=${job.id}` : "/employer/applicants"} className="text-meta underline">Applicants{job ? ` for ${job.title}` : ""}</Link>
          {order.length > 1 ? (
            <nav aria-label="Other applicants" className="flex items-center gap-1 text-meta text-muted">
              <span className="mr-1">{at + 1} of {order.length}</span>
              {prev ? <Link href={`/employer/applicants/${prev}`} aria-label="Previous applicant (K)" title="Previous (K)" className="flex size-10 items-center justify-center hover:bg-canvas rounded-[var(--radius-control)]"><ChevronLeft size={18} aria-hidden /></Link> : null}
              {next ? <Link href={`/employer/applicants/${next}`} aria-label="Next applicant (J)" title="Next (J)" className="flex size-10 items-center justify-center hover:bg-canvas rounded-[var(--radius-control)]"><ChevronRight size={18} aria-hidden /></Link> : null}
            </nav>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-title font-bold">{s.name}</h1>
          <Tag tone={HIRING_TONE[stage]}>{HIRING_LABEL[stage]}</Tag>
          {flags.length ? <Tag tone="warning">{flags.length === 1 ? "1 answer flagged" : `${flags.length} answers flagged`}</Tag> : null}
        </div>
        <p className="mt-1 text-body text-muted">
          {s.headline ? `${s.headline}. ` : ""}Applied {when(app.submitted_at)} for {job ? <Link href={`/employer/jobs/${job.id}`} className="underline">{job.title}</Link> : s.jobTitle}
        </p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* The résumé, on the page. */}
        <section aria-label="Résumé" className="flex flex-col gap-2">
          {s.deleted ? <p className="border border-border bg-surface p-5 text-body rounded-[var(--radius-card)]">This person deleted their account. Their details and résumé are gone.</p>
            : doc?.mime_type === "application/pdf" ? (
              <iframe src={`/employer/applicants/${app.id}/resume?inline=1`} title={`${s.name}'s résumé`} className="h-[78vh] w-full border border-border bg-surface rounded-[var(--radius-card)]" />
            ) : wordText ? (
              <div className="max-h-[78vh] overflow-auto whitespace-pre-line break-words border border-border bg-surface p-6 text-body rounded-[var(--radius-card)]">{wordText}</div>
            ) : <p className="border border-border bg-surface p-5 text-body text-muted rounded-[var(--radius-card)]">{doc ? "This résumé can't be shown here. Download it to read it." : "No résumé was sent."}</p>}
          {doc ? <a href={`/employer/applicants/${app.id}/resume`} className="self-start text-meta font-bold underline">Download {doc.name}</a> : null}
        </section>

        <div className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 border border-border bg-surface p-5 rounded-[var(--radius-card)]">
            <StageSelect id={app.id} stage={stage} />
            {(invite || !["rejected", "withdrawn", "hired"].includes(stage)) && !s.deleted ? <InviteToInterview applicationId={app.id} first={first} job={job?.title ?? s.jobTitle ?? "the job"} invite={invite} tz={tz} /> : null}
            {!["rejected", "withdrawn", "hired"].includes(stage) && !s.deleted ? <RejectWithNote applicationId={app.id} first={first} job={job?.title ?? s.jobTitle ?? "the job"} company={current.name} /> : null}
          </section>

          {!s.deleted ? (
            <section className="border border-border bg-surface p-5 rounded-[var(--radius-card)]">
              <h2 className="text-card font-bold">Fit</h2>
              <dl className="mt-2 divide-y divide-border">
                {s.place ? <div className="py-2"><dt className="text-meta text-muted">Lives in</dt><dd>{s.place}</dd></div> : null}
                {s.experience ? <div className="py-2"><dt className="text-meta text-muted">Experience</dt><dd>{s.experience}</dd></div> : null}
                {s.languages.length ? <div className="py-2"><dt className="text-meta text-muted">Languages</dt><dd>{s.languages.join(", ")}</dd></div> : null}
                {s.salary ? <div className="py-2"><dt className="text-meta text-muted">Pay hope</dt><dd>{s.salary}{jobPay ? <span className="text-meta text-muted">. The job pays {jobPay}.</span> : null}</dd></div> : null}
                {s.answers.filter((a) => a.kind === "yes_no").map((a, i) => (
                  <div key={i} className="py-2">
                    <dt className="text-meta text-muted">{a.prompt}</dt>
                    <dd className="flex flex-wrap items-center gap-2"><strong>{a.answer === "yes" ? "Yes" : a.answer === "no" ? "No" : "No answer"}</strong>{a.flagged ? <Tag tone="warning">You asked for {a.wanted === "yes" ? "Yes" : "No"}</Tag> : null}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-body">
                {s.email ? <a href={`mailto:${s.email}`} className="underline">{s.email}</a> : null}
                {s.phone ? <a href={`tel:${s.phone.replace(/[^+0-9]/g, "")}`} className="underline">{s.phone}</a> : null}
                {s.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener nofollow" className="underline">{l.label}</a>)}
              </div>
            </section>
          ) : null}

          <section className="border border-border bg-surface p-5 rounded-[var(--radius-card)]">
            <Rating applicationId={app.id} mine={mine} average={avg} count={ratings?.length ?? 0} />
          </section>
        </div>
      </div>

      {s.answers.some((a) => a.kind === "text") ? (
        <section>
          <h2 className="text-card font-bold">Answers</h2>
          <dl className="mt-3 flex max-w-[860px] flex-col gap-4">
            {s.answers.filter((a) => a.kind === "text").map((a, i) => (
              <div key={i}>
                <dt className="text-meta font-bold">{a.prompt}</dt>
                <dd className="mt-1 whitespace-pre-line break-words text-body">{a.answer || "No answer"}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      {s.note ? (
        <section className="max-w-[860px]">
          <h2 className="text-card font-bold">Note from {s.deleted ? "the candidate" : s.name}</h2>
          <p className="mt-2 whitespace-pre-line break-words text-body">{s.note}</p>
        </section>
      ) : null}

      <section className="max-w-[860px] border-t border-border pt-6">
        <h2 className="text-card font-bold">Team notes</h2>
        <HiringNotes applicationId={app.id} me={user.id} notes={(notes ?? []).map((n) => ({ ...n, author: who(n.author_id), when: when(n.created_at) }))} />
      </section>

      <section className="max-w-[860px] border-t border-border pt-6">
        <h2 className="mb-3 text-card font-bold">History</h2>
        <ul className="flex flex-col gap-1 text-body">
          {(events ?? []).map((e, i) => (
            <li key={i}>
              <span className="text-meta text-muted">{when(e.created_at)}</span>{" "}
              {e.kind === "submitted" ? "Applied" : e.kind === "withdrawn" ? `${s.name} withdrew` : `${who(e.actor_id)} moved to ${HIRING_LABEL[e.to_stage as HiringStage] ?? e.to_stage}`}
              {e.message ? <p className="mt-1 whitespace-pre-line border-l-2 border-border pl-3 text-meta text-muted">Note sent: {e.message}</p> : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
