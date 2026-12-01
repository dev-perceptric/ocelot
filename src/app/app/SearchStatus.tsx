"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { askConfirm } from "@/components/Dialog";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui";
import { SEARCH_STATUSES, statusLine, type SearchStatus } from "@/lib/searchStatus";
import { archiveOpenCards, mySearchStatus, setSearchStatus } from "./profile/actions";

const SAID: Record<SearchStatus, string> = {
  active: "Status: Actively looking. Job alerts are on.",
  open: "Status: Open to offers. Job alerts come at most weekly.",
  paused: "Search paused. Job alerts are off.",
  hired: "Status: Got a job. Job alerts are off.",
};

// Where the search stands, in the sidebar and on Home (docs/m8-resumes-and-status.md, part 2). Only the person sees it.
export function StatusPicker({ status, id }: { status: SearchStatus; id: string }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [seen, setSeen] = useState(status);
  if (status !== seen) { setSeen(status); setValue(status); }
  const change = async (v: string | null) => {
    if (!v || v === value) return;
    const before = value;
    setValue(v as SearchStatus);
    const r = await setSearchStatus(v);
    if (!r.ok) { setValue(before); return toast(r.message ?? "That didn't save. Try again."); }
    toast(SAID[v as SearchStatus]);
    router.refresh();
  };
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-label font-bold text-muted">Job search status</label>
      <Select id={id} value={value} onChange={change} options={SEARCH_STATUSES.map((s) => ({ value: s.value, label: s.label }))} />
      <p className="text-label text-muted">{statusLine(value)} Only you can see this.</p>
    </div>
  );
}

// After a card moves to Accepted: offer to set the status to Got a job.
export async function offerGotAJob() {
  if ((await mySearchStatus()) === "hired") return;
  const yes = await askConfirm({
    title: "Congrats on the new role.",
    body: "Set your job search status to Got a job? Ocelot stops job alerts, and you can archive your other open cards from Home. You can change this any time.",
    confirm: "Yes, I got a job",
  });
  if (!yes) return;
  const r = await setSearchStatus("hired");
  toast(r.ok ? SAID.hired : r.message ?? "That didn't save. Try again.");
}

// On Home while the search is paused or done.
export function StatusBanner({ status, openCards }: { status: SearchStatus; openCards: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (status !== "paused" && status !== "hired") return null;
  const set = (s: SearchStatus) => start(async () => {
    const r = await setSearchStatus(s);
    toast(r.ok ? SAID[s] : r.message ?? "That didn't save. Try again.");
    if (r.ok) router.refresh();
  });
  const archive = () => start(async () => {
    const ok = await askConfirm({
      title: `Archive ${openCards === 1 ? "1 open card" : `${openCards} open cards`}?`,
      body: "Saved, Applied, Interviewing and Offer cards move to Archived. Your notes stay, and you can move any card back.",
      confirm: "Archive cards",
    });
    if (!ok) return;
    const r = await archiveOpenCards();
    toast(r.ok ? `Archived ${r.count === 1 ? "1 card" : `${r.count} cards`}. Find them in the tracker under Closed.` : r.message ?? "That didn't work. Try again.");
    if (r.ok) router.refresh();
  });
  return (
    <section className="mt-6 flex flex-col gap-3 border border-border border-l-4 border-l-ink bg-surface p-5 rounded-[var(--radius-card)]">
      {status === "paused" ? (
        <>
          <h2 className="text-card font-bold">Your search is paused</h2>
          <p className="text-body text-muted">No job alerts go out. Your tracker, notes and résumés stay as they are.</p>
          <div><Button disabled={pending} aria-busy={pending} onClick={() => set("active")}>Resume my search</Button></div>
        </>
      ) : (
        <>
          <h2 className="text-card font-bold">Congrats on the new role.</h2>
          <p className="text-body text-muted">
            Job alerts are off.{openCards ? ` You still have ${openCards === 1 ? "1 open card" : `${openCards} open cards`} in your tracker.` : ""}
          </p>
          <div className="flex flex-wrap gap-3">
            {openCards ? <Button disabled={pending} aria-busy={pending} onClick={archive}>Archive open cards</Button> : null}
            <Button variant="outline" disabled={pending} onClick={() => set("open")}>Stay open to offers</Button>
          </div>
        </>
      )}
    </section>
  );
}
