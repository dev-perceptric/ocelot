"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { askConfirm } from "@/components/Dialog";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button, IconButton, textAreaClass } from "@/components/ui";
import { HIRING_LABEL, SETTABLE, type HiringStage } from "@/lib/hiring";
import { Trash2 } from "lucide-react";
import { addNote, deleteNote, moveApplicants, rateApplicant, rejectWithNote } from "../actions";

export function StageSelect({ id, stage }: { id: string; stage: HiringStage }) {
  const router = useRouter();
  const [value, setValue] = useState<string>(stage);
  if (stage === "withdrawn") return <p className="text-body">The candidate withdrew.</p>;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="hiring-stage" className="text-meta font-bold">Stage</label>
      <Select id="hiring-stage" value={value} options={SETTABLE.map((s) => ({ value: s, label: HIRING_LABEL[s] }))} onChange={async (v) => {
        if (!v || v === value) return;
        const before = value;
        setValue(v);
        const r = await moveApplicants([id], v);
        if (!r.ok) { setValue(before); return toast(r.message ?? "That didn't move. Try again."); }
        toast(`Moved to ${HIRING_LABEL[v as HiringStage]}`);
        router.refresh();
      }} />
    </div>
  );
}

type Note = { id: string; author_id: string; author: string; body: string; when: string };

export function HiringNotes({ applicationId, me, notes }: { applicationId: string; me: string; notes: Note[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    setBusy(true);
    const r = await addNote(applicationId, text);
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "The note didn't save. Try again.");
    setText("");
    toast("Note added");
    router.refresh();
  };
  const remove = async (n: Note) => {
    if (!(await askConfirm({ title: "Delete this note?", confirm: "Delete note", danger: true }))) return;
    const r = await deleteNote(applicationId, n.id);
    toast(r.ok ? "Note deleted" : r.message ?? "That didn't delete. Try again.");
    if (r.ok) router.refresh();
  };
  return (
    <div className="mt-3 flex flex-col gap-4">
      {notes.length ? (
        <ul className="flex flex-col gap-3">
          {notes.map((n) => (
            <li key={n.id} className="flex items-start gap-3 border border-border bg-surface p-4 rounded-[var(--radius-card)]">
              <div className="min-w-0 flex-1">
                <p className="text-meta text-muted">{n.author}, {n.when}</p>
                <p className="mt-1 whitespace-pre-line break-words text-body">{n.body}</p>
              </div>
              {n.author_id === me ? <IconButton label="Delete note" onClick={() => remove(n)}><Trash2 size={18} strokeWidth={1.75} aria-hidden /></IconButton> : null}
            </li>
          ))}
        </ul>
      ) : null}
      <label htmlFor="new-note" className="sr-only">New note</label>
      <textarea id="new-note" rows={3} maxLength={5000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Only your team sees notes" className={textAreaClass} />
      <div><Button variant="outline" disabled={busy || !text.trim()} aria-busy={busy} onClick={add}>Add note</Button></div>
    </div>
  );
}

// ---------- Review helpers (docs/m10-hiring.md, part 3) ----------

// This teammate's stars, with the team's average beside them. Clicking your current rating clears it.
export function Rating({ applicationId, mine, average, count }: { applicationId: string; mine: number; average: number | null; count: number }) {
  const router = useRouter();
  const [stars, setStars] = useState(mine);
  const rate = async (n: number) => {
    const next = n === stars ? 0 : n;
    const before = stars;
    setStars(next);
    const r = await rateApplicant(applicationId, next);
    if (!r.ok) { setStars(before); return toast(r.message ?? "That didn't save. Try again."); }
    router.refresh();
  };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-meta font-bold">Your rating</p>
      <div role="group" aria-label="Your rating" className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => rate(n)} aria-pressed={stars >= n} aria-label={`${n} of 5`}
            className={`flex size-10 items-center justify-center text-[26px] leading-none ${stars >= n ? "text-ink" : "text-border hover:text-muted"}`}>★</button>
        ))}
      </div>
      <p className="text-meta text-muted">{average === null ? "No team ratings yet." : `Team average ${average.toFixed(1)} from ${count === 1 ? "1 rating" : `${count} ratings`}.`} Only your team sees ratings.</p>
    </div>
  );
}

// "Not moving forward" with a kind note the candidate gets by email and sees on their card. They can edit it first.
export function RejectWithNote({ applicationId, first, job, company }: { applicationId: string; first: string; job: string; company: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState(`Hi ${first}, thank you for applying to ${job} at ${company} and for the time you put into it. We've decided to move forward with other candidates for this role. We'd be glad to see you apply again.`);
  if (!open) return <Button variant="outline" onClick={() => setOpen(true)}>Not moving forward, with a note</Button>;
  const send = async () => {
    setBusy(true);
    const r = await rejectWithNote(applicationId, text);
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "That didn't work. Try again.");
    toast(`Moved to Not moving forward. ${first} gets your note by email within the hour.`);
    setOpen(false);
    router.refresh();
  };
  return (
    <div className="flex flex-col gap-2 border border-border bg-surface p-4 rounded-[var(--radius-card)]">
      <label htmlFor="reject-note" className="text-meta font-bold">Note to {first}</label>
      <textarea id="reject-note" rows={5} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} className={textAreaClass} />
      <p className="text-meta text-muted">It goes in their email and on their tracker card. It&apos;s sent within the hour, so you can still move them back.</p>
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} aria-busy={busy} onClick={send}>Send and move</Button>
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
      </div>
    </div>
  );
}

// J and K open the next and previous applicant for the same job.
export function KeyNav({ prev, next }: { prev: string | null; next: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, [contenteditable], [role=dialog], [role=listbox]")) return;
      if (e.key === "j" && next) router.push(`/employer/applicants/${next}`);
      if (e.key === "k" && prev) router.push(`/employer/applicants/${prev}`);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prev, next, router]);
  return null;
}
