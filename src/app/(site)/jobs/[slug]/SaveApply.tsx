"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Modal } from "@/components/Dialog";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button, ButtonLink } from "@/components/ui";
import { STAGE_LABEL, type Stage } from "@/lib/tracker";
import { savedToast } from "@/components/JobCard";
import { markApplied, saveJob } from "@/app/app/tracker/actions";
import { resumesForJob } from "@/app/app/resumes/actions";

type Props = { jobId: string; slug: string; title: string; company: string; applyUrl: string | null; signedIn: boolean; card: { id: string; stage: Stage } | null; hint?: boolean };

type Choices = Awaited<ReturnType<typeof resumesForJob>>;

// Apply opens the company's page in a new tab; when the person comes back, we ask whether they applied, and which
// résumé they sent (Ocelot suggests the one tagged for this job's area). Clicking the link alone never marks a job
// as Applied.
// hint={false} leaves out the "Log in to track this job" line where space is short (the phone bar, the side panel).
export function ApplyButton({ jobId, slug, title, company, applyUrl, signedIn, card, hint = true }: Props) {
  const [asking, setAsking] = useState(false);
  const [choices, setChoices] = useState<Choices | null>(null);
  const [resume, setResume] = useState("");
  const [pending, start] = useTransition();
  if (!applyUrl) return null;
  const alreadyApplied = card && card.stage !== "saved";
  const ask = () => {
    setTimeout(() => setAsking(true), 400);
    if (!choices) void resumesForJob(jobId).then((c) => { setChoices(c); setResume(c.pick ?? ""); }).catch(() => undefined);
  };
  return (
    <>
      <ButtonLink href={applyUrl} target="_blank" rel="noopener nofollow"
        onClick={() => { if (signedIn && !alreadyApplied) ask(); }}>
        Apply on company site
      </ButtonLink>
      {signedIn ? (
        <Modal open={asking} onClose={() => setAsking(false)} title={`Did you apply to ${title}?`} size="sm" footer={
          <>
            <Button variant="ghost" onClick={() => setAsking(false)}>Not yet</Button>
            <Button disabled={pending} aria-busy={pending} onClick={() => start(async () => {
              const r = await markApplied(jobId, resume || null);
              setAsking(false);
              toast(r.ok ? "Moved to Applied in My search" : r.message ?? "That didn't save.");
            })}>Yes, I applied</Button>
          </>
        }>
          <p>We&apos;ll move {title} at {company} to Applied in your tracker.</p>
          {choices?.resumes.length ? (
            <div className="mt-4 flex flex-col gap-2">
              <label htmlFor={`sent-${jobId}`} className="text-meta font-bold">Which résumé did you send?</label>
              <Select id={`sent-${jobId}`} value={resume} onChange={(v) => setResume(v ?? "")}
                options={[...choices.resumes.map((r) => ({ value: r.id, label: r.name })), { value: "", label: "Don't record a résumé" }]} />
              {resume && resume === choices.pick && choices.reason ? <p className="text-meta text-muted">Suggested: {choices.reason}.</p> : null}
            </div>
          ) : null}
        </Modal>
      ) : hint ? (
        <p className="text-meta text-muted"><Link href={`/login?next=/jobs/${slug}`} className="underline">Log in</Link> to track this job.</p>
      ) : null}
    </>
  );
}

export function SaveButton({ jobId, slug, signedIn, card }: Props) {
  const [saved, setSaved] = useState(card);
  const [pending, start] = useTransition();
  if (!signedIn) {
    return <ButtonLink href={`/login?next=/jobs/${slug}`} variant="outline"><Bookmark size={18} strokeWidth={1.75} aria-hidden />Save job</ButtonLink>;
  }
  if (saved) {
    return (
      <ButtonLink href={`/app/tracker/${saved.id}`} variant="outline">
        <BookmarkCheck size={18} strokeWidth={1.75} aria-hidden />{saved.stage === "saved" ? "Saved" : STAGE_LABEL[saved.stage]} in My search
      </ButtonLink>
    );
  }
  return (
    <Button variant="outline" disabled={pending} aria-busy={pending} onClick={() => start(async () => {
      const r = await saveJob(jobId);
      if (r.ok && r.id) { setSaved({ id: r.id, stage: "saved" }); savedToast(r.id); }
      else toast(r.message ?? "That didn't save.");
    })}>
      <Bookmark size={18} strokeWidth={1.75} aria-hidden />Save job
    </Button>
  );
}

// Applying on Ocelot: the form, or once sent, the date and a link to the card.
export function OcelotApply({ slug, signedIn, applied }: { slug: string; signedIn: boolean; applied: { day: string; cardId: string | null } | null }) {
  if (applied) {
    return <ButtonLink href={applied.cardId ? `/app/tracker/${applied.cardId}` : "/app/tracker"} variant="outline">Applied {applied.day}</ButtonLink>;
  }
  return <ButtonLink href={signedIn ? `/jobs/${slug}/apply` : `/login?next=/jobs/${slug}/apply`}>Apply</ButtonLink>;
}
