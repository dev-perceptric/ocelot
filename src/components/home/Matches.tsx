"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { Signals } from "@/lib/home/data";
import { pickHref, type Pick } from "@/lib/home/signals";
import { Logo, Marked, Name, plural } from "./parts";

export type Found = Signals | "failed" | undefined;

// The companies behind one search. The first set comes with the page; the others are asked for when picked
// (/api/home/signals) and kept while the page is open.
export function useMatches(start: Pick, first?: Signals) {
  const [pick, setPick] = useState(start);
  const [found, setFound] = useState<Record<string, Found>>(first ? { [start.key]: first } : {});
  const asked = useRef(new Set(first ? [start.key] : []));
  const choose = async (p: Pick) => {
    setPick(p);
    if (asked.current.has(p.key)) return;
    asked.current.add(p.key);
    setFound((f) => ({ ...f, [p.key]: undefined }));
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
  return { pick, choose, now: found[pick.key] };
}

// Each company with the sentence its job post was found by.
export function Matches({ pick, now, max = 4 }: { pick: Pick; now: Found; max?: number }) {
  const rows = now && now !== "failed" ? now.rows.slice(0, max) : [];
  return (
    <div className="sr2" aria-live="polite" aria-busy={!now}>
      {!now ? <div role="status" aria-label="Loading">{Array.from({ length: max }, (_, i) => <div key={i} className="ac wait"><span className="lg" /><span /></div>)}</div>
        : now === "failed" || !rows.length ? <p className="none">These companies didn&apos;t load. You can still <Link href={pickHref(pick)}>see the jobs</Link>.</p>
        : <>
          <p className="ct"><b>{plural(now.total, "live job")}</b> {now.total === 1 ? "matches" : "match"} right now. <Link href={pickHref(pick)}>See them all</Link></p>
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
  );
}
