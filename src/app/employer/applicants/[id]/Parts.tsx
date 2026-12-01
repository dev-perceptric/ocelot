"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { askConfirm } from "@/components/Dialog";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button, IconButton, inputClass, textAreaClass } from "@/components/ui";
import { HIRING_LABEL, SETTABLE, type HiringStage } from "@/lib/hiring";
import { Trash2 } from "lucide-react";
import { addNote, cancelInterviewInvite, deleteNote, moveApplicants, rateApplicant, rejectWithNote, sendInterviewInvite } from "../actions";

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

// ---------- Interview invites (docs/m10-hiring.md, part 4) ----------

export type Invite = { id: string; status: "open" | "chosen"; times: string[]; chosen: string | null; minutes: number };

// Offer up to three times. The candidate picks one; it lands in their tracker and your team gets an email.
export function InviteToInterview({ applicationId, first, job, invite, tz }: { applicationId: string; first: string; job: string; invite: Invite | null; tz: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slots, setSlots] = useState([{ date: "", time: "" }, { date: "", time: "" }, { date: "", time: "" }]);
  const [minutes, setMinutes] = useState("45");
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState(`Hi ${first}, thanks for applying to ${job}. We'd like to talk on video. Pick the time that works best for you.`);
  const cancel = async () => {
    if (!invite || !(await askConfirm({ title: invite.status === "chosen" ? "Cancel this interview?" : "Take back these times?", body: `${first} will see it's no longer offered. To change the time, cancel and send new times.`, confirm: "Cancel invite", danger: true }))) return;
    const r = await cancelInterviewInvite(applicationId, invite.id);
    toast(r.ok ? "Invite cancelled" : r.message ?? "That didn't work. Try again.");
    if (r.ok) router.refresh();
  };
  if (invite) {
    return (
      <div className="flex flex-col gap-2 border border-border bg-surface p-4 rounded-[var(--radius-card)]">
        <p className="text-meta font-bold">Interview</p>
        {invite.status === "chosen"
          ? <p className="text-body"><strong>{invite.chosen}</strong> ({tz.replace(/_/g, " ")}), {invite.minutes} minutes. It&apos;s in {first}&apos;s tracker.</p>
          : <p className="text-body">Waiting for {first} to pick: {invite.times.join("; ")} ({tz.replace(/_/g, " ")}).</p>}
        <div><Button variant="ghost" onClick={cancel}>{invite.status === "chosen" ? "Cancel interview" : "Take back these times"}</Button></div>
      </div>
    );
  }
  if (!open) return <Button onClick={() => setOpen(true)}>Invite to interview</Button>;
  const send = async () => {
    setBusy(true);
    const r = await sendInterviewInvite(applicationId, { slots, minutes: Number(minutes), url, message });
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "That didn't send. Try again.");
    toast(`Invite sent. ${first} picks a time by email or in their tracker.`);
    setOpen(false);
    router.refresh();
  };
  return (
    <div className="flex flex-col gap-3 border border-border bg-surface p-4 rounded-[var(--radius-card)]">
      <p className="text-meta font-bold">Offer up to three times <span className="font-normal text-muted">({tz.replace(/_/g, " ")})</span></p>
      {slots.map((s, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,8rem)] gap-2">
          <label className="sr-only" htmlFor={`slot-date-${i}`}>Time {i + 1} date</label>
          <input id={`slot-date-${i}`} type="date" value={s.date} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} className={inputClass} />
          <label className="sr-only" htmlFor={`slot-time-${i}`}>Time {i + 1} time</label>
          <input id={`slot-time-${i}`} type="time" value={s.time} onChange={(e) => setSlots(slots.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} className={inputClass} />
        </div>
      ))}
      <div className="grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <div><label htmlFor="iv-minutes" className="text-meta font-bold">How long</label><div className="mt-1"><Select id="iv-minutes" value={minutes} onChange={(v) => setMinutes(v ?? "45")} options={["30", "45", "60", "90"].map((m) => ({ value: m, label: `${m} minutes` }))} /></div></div>
        <div><label htmlFor="iv-url" className="text-meta font-bold">Meeting link (optional)</label><input id="iv-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://meet.example.com/abc" className={`${inputClass} mt-1`} /></div>
      </div>
      <label htmlFor="iv-message" className="text-meta font-bold">Message</label>
      <textarea id="iv-message" rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} className={textAreaClass} />
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} aria-busy={busy} onClick={send}>Send invite</Button>
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cancel</Button>
      </div>
    </div>
  );
}
