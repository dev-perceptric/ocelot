"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui";
import { chooseInterviewSlot } from "../actions";

// A company offered interview times (docs/m10-hiring.md, part 4). Picking one puts the interview on this card and
// tells the company.
export function PickInterview({ cardId, inviteId, company, slots, minutes, message, tz }: {
  cardId: string; inviteId: string; company: string; slots: { iso: string; label: string }[]; minutes: number; message: string; tz: string;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = async () => {
    if (!picked) return;
    setBusy(true);
    const r = await chooseInterviewSlot(cardId, inviteId, picked);
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "That didn't save. Try again.");
    toast(`Interview booked. ${company} has been told.`);
    router.refresh();
  };
  return (
    <section className="flex flex-col gap-3 border-2 border-ink bg-surface p-5 rounded-[var(--radius-card)]">
      <h2 className="text-card font-bold">{company} would like to interview you</h2>
      {message ? <p className="whitespace-pre-line text-body">{message}</p> : null}
      <p className="text-meta text-muted">{minutes} minutes. Times in your time zone ({tz.replace(/_/g, " ")}).</p>
      <div role="radiogroup" aria-label="Interview times" className="flex flex-wrap gap-2">
        {slots.map((s) => (
          <button key={s.iso} type="button" role="radio" aria-checked={picked === s.iso} onClick={() => setPicked(s.iso)}
            className={`min-h-11 border px-4 font-bold rounded-[var(--radius-control)] ${picked === s.iso ? "border-ink bg-ink text-surface" : "border-input-border bg-surface hover:border-ink"}`}>
            {s.label}
          </button>
        ))}
      </div>
      <div><Button disabled={!picked || busy} aria-busy={busy} onClick={pick}>Book this time</Button></div>
    </section>
  );
}
