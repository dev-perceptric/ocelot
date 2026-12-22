"use client";

import { Matches, useMatches } from "@/components/home/Matches";
import { Name } from "@/components/home/parts";
import type { Signals } from "@/lib/home/data";
import { capital, toolLogo, type Pick } from "@/lib/home/signals";

// A few searches side by side, each with the companies that match it now. Used on the solutions pages.
export function PickPanel({ picks, first }: { picks: Pick[]; first: Signals }) {
  const { pick, choose, now } = useMatches(picks[0], first);
  return (
    <div className="bx">
      <div className="pks" role="group" aria-label="Clues to look for">
        {picks.map((p) => <button key={p.key} type="button" aria-pressed={p.key === pick.key} onClick={() => choose(p)}>{p.q && toolLogo(p.label) ? <Name>{p.label}</Name> : p.q ? capital(p.label) : `Hiring: ${p.label}`}</button>)}
      </div>
      <Matches pick={pick} now={now} />
    </div>
  );
}
