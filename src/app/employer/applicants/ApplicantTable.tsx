"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Menu } from "@/components/Menu";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Table, Tag, Td, Th } from "@/components/ui";
import { HIRING_LABEL, HIRING_TONE, SETTABLE, type HiringStage } from "@/lib/hiring";
import { moveApplicants } from "./actions";

export type Row = { id: string; name: string; headline: string | null; job: string; stage: HiringStage; applied: string; flags?: number; rating?: number | null };

export function JobFilter({ jobs, value }: { jobs: { id: string; title: string }[]; value: string | null }) {
  const router = useRouter();
  return (
    <Select aria-label="Job" value={value ?? ""} placeholder="All jobs"
      options={[{ value: "", label: "All jobs" }, ...jobs.map((j) => ({ value: j.id, label: j.title }))]}
      onChange={(v) => router.push(v ? `/employer/applicants?job=${v}` : "/employer/applicants")} />
  );
}

export function ApplicantTable({ rows, showJob }: { rows: Row[]; showJob: boolean }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const all = rows.length > 0 && rows.every((r) => picked.has(r.id));
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const move = async (stage: HiringStage) => {
    setBusy(true);
    const r = await moveApplicants([...picked], stage);
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "That didn't move. Try again.");
    toast(r.moved === 1 ? `Moved 1 applicant to ${HIRING_LABEL[stage]}` : `Moved ${r.moved} applicants to ${HIRING_LABEL[stage]}`);
    setPicked(new Set());
    router.refresh();
  };

  return (
    <>
      {picked.size ? (
        <div className="mb-3 flex items-center gap-3 border border-border bg-surface px-4 py-2 rounded-[var(--radius-card)]" role="region" aria-label="Selected applicants">
          <span className="text-body font-bold">{picked.size} selected</span>
          <div className={busy ? "pointer-events-none opacity-60" : ""}>
            <Menu label="Move selected" items={SETTABLE.map((s) => ({ label: `Move to ${HIRING_LABEL[s]}`, onSelect: () => move(s) }))} />
          </div>
          <button type="button" className="ml-auto text-meta underline" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      ) : null}
      <Table label="Applicants">
        <thead>
          <tr>
            <Th className="w-10">
              <input type="checkbox" aria-label="Select all" checked={all} onChange={() => setPicked(all ? new Set() : new Set(rows.map((r) => r.id)))} className="size-5 accent-ink" />
            </Th>
            <Th>Name</Th>{showJob ? <Th className="hidden md:table-cell">Job</Th> : null}<Th className="hidden sm:table-cell">Applied</Th><Th>Stage</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td><input type="checkbox" aria-label={`Select ${r.name}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="size-5 accent-ink" /></Td>
              <Td>
                <Link href={`/employer/applicants/${r.id}`} className="font-bold hover:underline">{r.name}</Link>
                {r.headline ? <p className="text-meta text-muted">{r.headline}</p> : null}
              </Td>
              {showJob ? <Td className="hidden text-meta md:table-cell">{r.job}</Td> : null}
              <Td className="hidden text-meta sm:table-cell">{r.applied}</Td>
              <Td>
                <span className="flex flex-wrap items-center gap-1"><Tag tone={HIRING_TONE[r.stage]}>{HIRING_LABEL[r.stage]}</Tag>{r.flags ? <Tag tone="warning">{r.flags === 1 ? "1 flag" : `${r.flags} flags`}</Tag> : null}</span>
                {r.rating !== undefined && r.rating !== null ? <span className="text-meta text-muted">★ {r.rating.toFixed(1)}</span> : null}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}

// ---------- The board (docs/m10-hiring.md, part 3) ----------

export type BoardCard = { id: string; name: string; headline: string | null; stage: HiringStage; applied: string; flags: number; rating: number | null; fresh: boolean };
const COLUMNS: HiringStage[] = ["new", "reviewing", "interviewing", "offer", "hired"];

// Applicants for one job as columns by stage. Drag a card to another column, or use its menu (works from the
// keyboard). Moves show at once and roll back if they don't save. Not moving forward and Withdrawn stay in the list.
export function ApplicantBoard({ cards: initial }: { cards: BoardCard[] }) {
  const router = useRouter();
  const [cards, setCards] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) { setSeen(initial); setCards(initial); }
  const [over, setOver] = useState<HiringStage | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  const move = async (id: string, stage: HiringStage) => {
    const card = cards.find((c) => c.id === id);
    if (!card || card.stage === stage) return;
    const before = cards;
    setCards(cards.map((c) => (c.id === id ? { ...c, stage } : c)));
    const r = await moveApplicants([id], stage);
    if (!r.ok) { setCards(before); return toast(r.message ?? "That didn't move. Try again."); }
    toast(`${card.name} moved to ${HIRING_LABEL[stage]}`);
    router.refresh();
  };

  return (
    <div className="-mx-5 grid snap-x auto-cols-[minmax(240px,80vw)] grid-flow-col gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:auto-cols-[minmax(200px,1fr)] md:px-0">
      {COLUMNS.map((stage) => {
        const list = cards.filter((c) => c.stage === stage);
        return (
          <section key={stage} aria-label={HIRING_LABEL[stage]}
            onDragOver={(e) => { if (dragging) { e.preventDefault(); setOver(stage); } }}
            onDragLeave={() => setOver((o) => (o === stage ? null : o))}
            onDrop={(e) => { e.preventDefault(); setOver(null); if (dragging) void move(dragging, stage); setDragging(null); }}
            className={`flex min-h-72 snap-start flex-col gap-2 bg-canvas p-2 rounded-[var(--radius-card)] ${over === stage ? "outline-2 outline-dashed outline-ink" : ""}`}>
            <h2 className="flex items-center justify-between px-2 pt-1 text-meta font-bold">{HIRING_LABEL[stage]}<span className="font-normal text-muted">{list.length}</span></h2>
            {list.map((c) => (
              <article key={c.id} draggable onDragStart={() => setDragging(c.id)} onDragEnd={() => { setDragging(null); setOver(null); }}
                className="relative flex flex-col gap-1 border border-border bg-surface p-3 hover:border-ink rounded-[var(--radius-control)]">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/employer/applicants/${c.id}`} className="min-w-0 break-words font-bold after:absolute after:inset-0 after:content-['']">{c.name}</Link>
                  <div className="relative z-10 -mr-2 -mt-2">
                    <Menu label={`Move ${c.name}`} items={COLUMNS.filter((s) => s !== c.stage).map((s) => ({ label: `Move to ${HIRING_LABEL[s]}`, onSelect: () => move(c.id, s) }))} />
                  </div>
                </div>
                {c.headline ? <p className="text-meta text-muted">{c.headline}</p> : null}
                {c.fresh || c.flags ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {c.fresh ? <Tag tone="info">New</Tag> : null}
                    {c.flags ? <Tag tone="warning">{c.flags === 1 ? "1 answer flagged" : `${c.flags} answers flagged`}</Tag> : null}
                  </div>
                ) : null}
                <p className="mt-1 flex items-center justify-between gap-2 text-meta text-muted">
                  <span aria-label={c.rating === null ? "Not rated" : `Team rating ${c.rating.toFixed(1)} of 5`}>{c.rating === null ? "Not rated" : `★ ${c.rating.toFixed(1)}`}</span>
                  <span>{c.applied}</span>
                </p>
              </article>
            ))}
            {!list.length ? <p className="px-2 text-meta text-muted">Nobody here.</p> : null}
          </section>
        );
      })}
    </div>
  );
}
