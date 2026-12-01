import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Tag } from "@/components/ui";
import { CANDIDATE_LABEL, type HiringStage } from "@/lib/hiring";
import { currentUser } from "@/lib/supabase/server";
import { cleanContacts, STAGE_LABEL, STAGE_TONE, type Stage } from "@/lib/tracker";
import { CardResume } from "../../resumes/ResumeParts";
import { CardDanger, Contacts, Details, Notes, StagePicker, Withdraw } from "./CardParts";
import { AddInterview, AddTask, InterviewList, TaskList } from "../../tasks/TaskParts";
import { PickInterview } from "./PickInterview";
import { myTimeZone } from "@/lib/myTz";
import { myResumes } from "@/lib/myResumes";
import { pickReason, pickResume } from "@/lib/resumes";
import { guessCategory } from "@/lib/ats/normalize";

export const metadata: Metadata = { title: "Tracker" };

// Offered interview times that haven't passed.
const upcoming = (slots: string[]) => { const now = Date.now(); return slots.filter((t) => new Date(t).getTime() > now); };
export const dynamic = "force-dynamic";

const EVENT: Record<string, (d: Record<string, string>) => string> = {
  created: (d) => `Added${d.from_ocelot ? " from Ocelot" : ""}`,
  stage: (d) => `Moved from ${STAGE_LABEL[d.from as Stage] ?? d.from} to ${STAGE_LABEL[d.to as Stage] ?? d.to}`,
  notes: () => "Notes updated",
  interview: (d) => `Interview added${d.title ? `: ${d.title}` : ""}`,
};

export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, user } = await currentUser();
  if (!user) redirect(`/login?next=/app/tracker/${id}`);
  const { data: c } = await supabase.from("tracker_items").select("*, job:jobs(slug, status, category)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const [tz, choices] = await Promise.all([myTimeZone(supabase, user.id), c.resume_id ? Promise.resolve([]) : myResumes(supabase, user.id)]);
  // With no résumé picked yet, the one tagged for this job's area (an outside job's area comes from its title).
  const area = (c.job as unknown as { category: string | null } | null)?.category ?? guessCategory(c.title);
  const suggestedPick = pickResume(choices, area);
  const suggested = suggestedPick ? { id: suggestedPick.id, name: suggestedPick.name, reason: pickReason(suggestedPick) } : null;
  // Times a company offered for an interview, waiting for a pick (docs/m10-hiring.md, part 4).
  const { data: invite } = c.application_id
    ? await supabase.from("interview_invites").select("id, slots, minutes, message").eq("application_id", c.application_id).eq("status", "open").maybeSingle()
    : { data: null };
  const [{ data: events }, { data: updates }, { data: tasks }, { data: interviews }, { data: resumes }, { data: app }] = await Promise.all([
    supabase.from("tracker_events").select("kind, detail, created_at").eq("item_id", id).order("created_at", { ascending: false }).limit(50),
    c.application_id
      ? supabase.from("application_events").select("kind, to_stage, created_at, message").eq("application_id", c.application_id).order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { kind: string; to_stage: string | null; created_at: string; message: string | null }[] }),
    supabase.from("tasks").select("id, title, due_at, done_at, item_id").eq("item_id", id),
    supabase.from("interviews").select("id, item_id, starts_at, title, meeting_url, notes").eq("item_id", id),
    // Your résumés, plus the one on this card if it was sent and then deleted.
    supabase.from("documents").select("id, name").eq("user_id", user.id)
      .or(c.resume_id ? `deleted_at.is.null,id.eq.${c.resume_id}` : "deleted_at.is.null").order("created_at", { ascending: false }),
    c.application_id
      ? supabase.from("applications").select("hiring_stage, agency_name").eq("id", c.application_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const job = c.job as { slug: string; status: string } | null;
  const stage = c.stage as Stage;
  // Notes update on every save; the history shows the latest one only.
  const history = (events ?? []).filter((e, i, all) => e.kind !== "notes" || all.findIndex((x) => x.kind === "notes") === i);
  const day = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex max-w-[860px] flex-col gap-10">
      <div>
        <Link href="/app/tracker" className="text-meta underline">Tracker</Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="break-words text-title font-bold">{c.title}</h1>
          <Tag tone={STAGE_TONE[stage]}>{STAGE_LABEL[stage]}</Tag>
        </div>
        <p className="mt-1 text-body text-muted">{[c.company, c.location, c.salary].filter(Boolean).join(" / ")}</p>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <StagePicker id={c.id} stage={stage} />
          {job ? <Link href={`/jobs/${job.slug}`} className="font-bold underline">View the listing on Ocelot</Link> : null}
          {c.url ? <a href={c.url} target="_blank" rel="noopener noreferrer nofollow" className="font-bold underline">Open the job link</a> : null}
        </div>
      </div>

      {c.application_id ? (
        <section className="border border-border bg-surface p-5 rounded-[var(--radius-card)]">
          <h2 className="text-card font-bold">Updates from the company</h2>
          {app?.agency_name ? <p className="mt-1 text-meta text-muted">Sent to {app.agency_name}, a recruiting agency hiring for {c.company}.</p> : null}
          <ul className="mt-3 flex flex-col gap-1 text-body">
            {(updates ?? []).map((u, i) => (
              <li key={i}>
                <span className="text-meta text-muted">{day(u.created_at)}</span> {u.kind === "submitted" ? "Application sent" : CANDIDATE_LABEL[(u.to_stage ?? "") as HiringStage] ?? u.to_stage}
                {/* A note the company sent with this update (docs/m10-hiring.md, part 3). */}
                {u.message ? <p className="mt-1 whitespace-pre-line border-l-2 border-border pl-3 text-body">{u.message}</p> : null}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-meta text-muted">The company&apos;s updates never change your own stage.</p>
          {app && !["withdrawn", "hired"].includes(app.hiring_stage) ? <div className="mt-4"><Withdraw cardId={c.id} applicationId={c.application_id} company={c.company} /></div> : null}
        </section>
      ) : null}

      <section className="grid gap-8 md:grid-cols-2">
        <div>
          {invite ? (
            <div className="mb-6">
              <PickInterview cardId={c.id} inviteId={invite.id} company={c.company || "The company"} minutes={invite.minutes} message={invite.message} tz={tz}
                slots={upcoming(invite.slots).map((t) => ({ iso: t, label: new Date(t).toLocaleString("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }))} />
            </div>
          ) : null}
          <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-card font-bold">Interviews</h2><AddInterview itemId={c.id} tz={tz} /></div>
          <InterviewList interviews={interviews ?? []} tz={tz} />
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between gap-3"><h2 className="text-card font-bold">Tasks</h2><AddTask itemId={c.id} tz={tz} /></div>
          <TaskList tasks={tasks ?? []} tz={tz} showJob={false} groups={false} />
        </div>
      </section>
      <section><Notes id={c.id} initial={c.notes} /></section>
      <section className="border-t border-border pt-6">
        {resumes?.length ? <div className="max-w-[360px]"><CardResume itemId={c.id} value={c.resume_id} resumes={resumes} suggested={suggested} /></div>
          : <Link href="/app/resumes" className="text-body font-bold underline">Upload a résumé</Link>}
      </section>
      <section className="border-t border-border pt-6"><h2 className="mb-4 text-card font-bold">Details</h2><Details id={c.id} values={{ title: c.title, company: c.company, url: c.url ?? "", location: c.location ?? "", salary: c.salary ?? "" }} /></section>
      <section className="border-t border-border pt-6"><h2 className="mb-4 text-card font-bold">Contacts</h2><Contacts id={c.id} initial={cleanContacts(c.contacts)} /></section>
      <section className="border-t border-border pt-6">
        <h2 className="mb-3 text-card font-bold">History</h2>
        <ul className="flex flex-col gap-1 text-body">
          {history.map((e, i) => <li key={i}><span className="text-meta text-muted">{day(e.created_at)}</span> {(EVENT[e.kind] ?? (() => e.kind))(e.detail as Record<string, string>)}</li>)}
        </ul>
      </section>
      <section className="border-t border-border pt-6"><CardDanger id={c.id} stage={stage} /></section>
    </div>
  );
}
