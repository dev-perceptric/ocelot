"use client";

import { Briefcase, Database, Flag, Layers, Search, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { asQuery, KINDS, toolLogo, type Pick } from "@/lib/home/signals";
import type { Signals } from "@/lib/home/data";
import { Logo, Marked, Name, plural } from "./parts";

const ICONS: Record<string, typeof Layers> = { tools: Layers, ai: Sparkles, hiring: Briefcase, first: UserPlus, priorities: Flag, compliance: ShieldCheck, data: Database };
const kindOf = (pick: Pick) => KINDS.find((k) => k.picks.includes(pick)) ?? KINDS[0];
const searchLink = (p: Pick) => (p.q ? `/jobs?q=${encodeURIComponent(asQuery(p.q))}` : `/jobs?category=${p.category}`);

// Pick a signal and see companies whose live job posts match it, each with the sentence it was found in. The first set
// comes with the page; the others are asked for when picked (/api/home/signals) and kept while the page is open.
export function FindPanel({ start, first }: { start: string; first: Signals }) {
  const initial = KINDS.flatMap((k) => k.picks).find((p) => p.key === start) ?? KINDS[0].picks[0];
  const [pick, setPick] = useState(initial);
  const [found, setFound] = useState<Record<string, Signals | "failed">>({ [initial.key]: first });
  const asked = useRef(new Set([initial.key]));
  const choose = async (p: Pick) => {
    setPick(p);
    if (asked.current.has(p.key)) return;
    asked.current.add(p.key);
    try {
      const r = await fetch(`/api/home/signals?pick=${p.key}`);
      if (!r.ok) throw new Error(String(r.status));
      const got = await r.json() as Signals;
      setFound((f) => ({ ...f, [p.key]: got }));
    } catch {
      asked.current.delete(p.key);
      setFound((f) => ({ ...f, [p.key]: "failed" }));
    }
  };
  const kind = kindOf(pick);
  const now = found[pick.key];
  const rows = now && now !== "failed" ? now.rows.slice(0, 4) : [];
  return (
    <div className="bx sales">
      <div className="sq">
        <Search size={20} aria-hidden />
        <span>Companies {kind.verb} <mark>{pick.q && toolLogo(pick.q) ? <Name>{pick.label}</Name> : pick.label}</mark></span>
        <span className="al">{kind.picks.filter((p) => p !== pick).map((p) => <button key={p.key} type="button" onClick={() => choose(p)}>{toolLogo(p.label) ? <Name>{p.label}</Name> : p.label}</button>)}</span>
      </div>
      <div className="sg">
        <div className="sd" role="group" aria-label="Kinds of signals">
          {KINDS.map((k) => { const Icon = ICONS[k.key]; return <button key={k.key} type="button" aria-pressed={k === kind} onClick={() => choose(k.picks[0])}><Icon size={17} aria-hidden />{k.name}</button>; })}
        </div>
        <div className="sr2" aria-live="polite" aria-busy={!now}>
          {!now ? <div role="status" aria-label="Loading">{[0, 1, 2, 3].map((i) => <div key={i} className="ac wait"><span className="lg" /><span /></div>)}</div>
            : now === "failed" || !rows.length ? <p className="none">These companies didn&apos;t load. You can still <Link href={searchLink(pick)}>see the jobs</Link>.</p>
            : <>
              <p className="ct"><b>{plural(now.total, "live job")}</b> match right now. <Link href={searchLink(pick)}>See them all</Link></p>
              {rows.map((r) => (
                <div key={r.slug} className="ac">
                  <Logo name={r.company} src={r.logo} />
                  <div>
                    <h3><Link href={`/companies/${r.slug}`}>{r.company}</Link><span>{plural(r.open, "open job")}</span></h3>
                    {r.quote ? <p className="qt"><Marked quote={r.quote} /></p> : null}
                    <p className="src">From <Link href={`/jobs/${r.job.slug}`}>{r.job.title}</Link></p>
                  </div>
                  <div className="tags">{r.tools.slice(0, 3).map((t) => <span key={t} className="g"><Name>{t}</Name></span>)}</div>
                </div>
              ))}
            </>}
        </div>
      </div>
    </div>
  );
}
