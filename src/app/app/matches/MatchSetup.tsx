"use client";

import { Check, FileText } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Select } from "@/components/Select";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui";
import { SENIORITY } from "@/lib/jobs";
import { MATCH_LEVELS, MATCH_PAY, MATCH_WHERE, type MatchPrefs } from "@/lib/matches";
import { COUNTRIES } from "@/lib/places";
import { CATEGORIES } from "@/lib/taxonomy";
import { countMatches, matchesFromResumes, saveMatches, skipMatches } from "./actions";

const countryOptions = COUNTRIES.map((c) => ({ value: c.country_code, label: c.name }));
const n = (x: number) => x.toLocaleString("en-US");

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-1.5 border px-3 text-meta font-bold rounded-full ${on ? "border-ink bg-ink text-surface" : "border-input-border bg-surface hover:border-ink"}`}>
      {on ? <Check size={14} strokeWidth={2.5} aria-hidden /> : null}{children}
    </button>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-5">
      <legend className="text-meta font-bold">{title}</legend>
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

// What the person wants (docs/m9-job-search.md, part 1). first: Home's first-run card, with every part, a live count
// and Skip. On the profile page (first={false}) workplaces and countries stay in the profile form above, so only the
// parts that live here are shown.
export function MatchSetup({ initial, first = false, hasResume = false }: { initial: MatchPrefs; first?: boolean; hasResume?: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState<string[] | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const picked = p.areas.length + p.where.length + p.countries.length + p.levels.length + (p.minPay ? 1 : 0);

  // The live count follows the picks, a moment after the last change.
  useEffect(() => {
    if (!first) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void countMatches(p).then(setCount).catch(() => setCount(null)); }, 300);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [p, first]);

  const save = async () => {
    setBusy(true);
    const r = await saveMatches(p, first);
    setBusy(false);
    if (!r.ok) return toast(r.message ?? "That didn't save. Try again.");
    toast(first ? "Done. Your matches update every hour." : "Job matches saved");
    router.refresh();
  };
  const fill = async () => {
    setBusy(true);
    const r = await matchesFromResumes().catch(() => null);
    setBusy(false);
    if (!r || !r.from.length) return toast("Nothing to fill in yet. Tag your résumés with job areas or add your experience to your profile.");
    setP({ ...p, ...r.prefs });
    setFrom(r.from);
  };
  const skip = async () => {
    await skipMatches();
    router.push("/app/jobs");
  };

  return (
    <div>
      {first ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-card font-bold">What are you looking for?</h2>
          {hasResume ? <Button variant="outline" className="min-h-10 px-3 text-meta" disabled={busy} onClick={fill}><FileText size={16} strokeWidth={1.75} aria-hidden />Fill in from my résumé</Button> : null}
        </div>
      ) : null}
      {from ? <p className="mt-3 bg-info-bg p-3 text-meta text-info rounded-[var(--radius-control)]">Filled in {from.join(", ")}. Check each pick.</p> : null}
      <Group title="Job areas">
        {CATEGORIES.map((c) => <Chip key={c.slug} on={p.areas.includes(c.slug)} onClick={() => setP({ ...p, areas: toggle(p.areas, c.slug) })}>{c.name}</Chip>)}
      </Group>
      {first ? (
        <>
          <Group title="Workplace">
            {MATCH_WHERE.map((w) => <Chip key={w.value} on={p.where.includes(w.value)} onClick={() => setP({ ...p, where: toggle(p.where, w.value) })}>{w.label}</Chip>)}
          </Group>
          <div className="mt-5 flex max-w-[480px] flex-col gap-2">
            <label htmlFor="match-countries" className="text-meta font-bold">Countries you can work in</label>
            <Select id="match-countries" multiple value={p.countries} onChange={(v) => setP({ ...p, countries: v })} options={countryOptions} placeholder="Choose countries" />
          </div>
        </>
      ) : null}
      <Group title="Lowest yearly pay you'd take">
        <Chip on={!p.minPay} onClick={() => setP({ ...p, minPay: null })}>Any</Chip>
        {MATCH_PAY.map((v) => <Chip key={v} on={p.minPay === v} onClick={() => setP({ ...p, minPay: p.minPay === v ? null : v })}>${v / 1000}k</Chip>)}
      </Group>
      <Group title="Level">
        {MATCH_LEVELS.map((l) => <Chip key={l} on={p.levels.includes(l)} onClick={() => setP({ ...p, levels: toggle(p.levels, l) })}>{SENIORITY[l]}</Chip>)}
      </Group>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Button disabled={busy || (first && !picked)} aria-busy={busy} onClick={save}>
          {first ? (picked ? (count === null ? "Show my matches" : `Show ${n(count)} matching ${count === 1 ? "job" : "jobs"}`) : "Pick at least one") : "Save job matches"}
        </Button>
        {first ? <Button variant="ghost" onClick={skip}>Skip for now</Button> : null}
        {first && picked && count !== null ? <p className="text-meta text-muted" aria-live="polite">{n(count)} live {count === 1 ? "job fits" : "jobs fit"} so far.</p> : null}
      </div>
    </div>
  );
}
