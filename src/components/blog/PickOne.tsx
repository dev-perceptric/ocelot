"use client";

import { useId, useState } from "react";

type Row = { need: string; tool: string; why: string; id: string; logo: string | null };

// A short "which one is for me?" box near the top of a post: pick what you need, and it points to a tool below.
export function PickOne({ ask, picks }: { ask: string; picks: Row[] }) {
  const [at, setAt] = useState(0), name = useId(), p = picks[at];
  return (
    <div className="mt-8 border border-border bg-tint p-5 font-[family-name:var(--font-ui)] rounded-[var(--radius-card)] md:p-7">
      <fieldset>
        <legend className="text-card font-black">{ask}</legend>
        <div className="mt-4 flex flex-wrap gap-2">
          {picks.map((x, i) => (
            <label key={x.need} className="flex min-h-11 cursor-pointer items-center border border-border bg-surface px-4 text-[15px] font-bold rounded-[var(--radius-control)] hover:border-ink has-checked:border-ink has-checked:bg-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink">
              <input type="radio" name={name} checked={i === at} onChange={() => setAt(i)} className="sr-only" />{x.need}
            </label>
          ))}
        </div>
      </fieldset>
      <div aria-live="polite" className="mt-5 flex items-start gap-4 border-t border-border pt-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small file of ours */}
        {p.logo ? <img src={p.logo} alt="" width={44} height={44} className="size-11 shrink-0 border border-line bg-surface object-contain rounded-[var(--radius-card)]" /> : null}
        <p className="text-body"><b className="block text-[18px] leading-6">Try {p.tool}</b>{p.why} <a href={`#${p.id}`} className="font-bold underline underline-offset-4 hover:no-underline">Read about {p.tool}</a></p>
      </div>
    </div>
  );
}
