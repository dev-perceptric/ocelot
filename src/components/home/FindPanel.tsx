"use client";

import { Briefcase, Database, Flag, Layers, Search, ShieldCheck, Sparkles, UserPlus } from "lucide-react";
import type { Signals } from "@/lib/home/data";
import { KINDS, toolLogo, type Pick } from "@/lib/home/signals";
import { Matches, useMatches } from "./Matches";
import { Name } from "./parts";

const ICONS: Record<string, typeof Layers> = { tools: Layers, ai: Sparkles, hiring: Briefcase, first: UserPlus, priorities: Flag, compliance: ShieldCheck, data: Database };
const kindOf = (pick: Pick) => KINDS.find((k) => k.picks.includes(pick)) ?? KINDS[0];

// Pick a kind of signal and see companies whose live job posts match it.
export function FindPanel({ start, first }: { start: string; first: Signals }) {
  const { pick, choose, now } = useMatches(KINDS.flatMap((k) => k.picks).find((p) => p.key === start) ?? KINDS[0].picks[0], first);
  const kind = kindOf(pick);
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
        <Matches pick={pick} now={now} />
      </div>
    </div>
  );
}
