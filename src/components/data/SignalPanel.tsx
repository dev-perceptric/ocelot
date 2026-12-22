"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Matches, useMatches } from "@/components/home/Matches";
import { Name } from "@/components/home/parts";
import type { Signals } from "@/lib/home/data";
import { capital, pickHref, toolLogo, type Pick } from "@/lib/home/signals";

// The searches behind one signal as a row of buttons, over a panel with the companies that match now.
export function SignalPanel({ picks, first, text }: { picks: Pick[]; first: Signals; text: string }) {
  const { pick, choose, now } = useMatches(picks[0], first);
  return (
    <>
      <div className="tb"><div className="tbs" role="group" aria-label="Clues to look for">
        {picks.map((p) => <button key={p.key} type="button" aria-pressed={p.key === pick.key} onClick={() => choose(p)}>{p.q && toolLogo(p.label) ? <Name>{p.label}</Name> : capital(p.label)}</button>)}
      </div></div>
      <div className="pn"><section>
        <h2>Companies that match today</h2>
        <p>{text}</p>
        <div className="bx"><Matches pick={pick} now={now} /></div>
        <div className="pf"><Link href={pickHref(pick)} className="b k">See the live jobs <ArrowRight size={18} aria-hidden /></Link></div>
      </section></div>
    </>
  );
}
