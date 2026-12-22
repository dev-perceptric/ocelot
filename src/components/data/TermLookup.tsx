"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Matches, useMatches } from "@/components/home/Matches";
import { Name } from "@/components/home/parts";
import type { Signals } from "@/lib/home/data";
import { capital, jobsHref, pickFor, suggest, toolLogo, type Pick } from "@/lib/home/signals";
import { Combo } from "./Combo";

// Look up a tool or a topic and see the companies that mention it, right under the box. Anything that isn't on the list
// opens as a job search, so no word leads nowhere.
export function TermLookup({ names, suggested, start, first, label, hint, sentence, children }: {
  names: string[]; suggested: string[]; start: Pick; first: Signals; label: string; hint: string; sentence: string; children?: ReactNode;
}) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const { pick, choose, now } = useMatches(start, first);
  const results = useRef<HTMLDivElement>(null);
  const show = (name: string) => {
    const p = pickFor(name);
    choose(p);
    setTyped("");
    window.history.replaceState(null, "", `?pick=${p.key}`);
    results.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const view = (n: string) => (toolLogo(n) ? <Name>{n}</Name> : capital(n));
  const options = suggest(names, typed).map((n) => ({ key: n, label: n, show: view(n) }));
  return (
    <>
      <div className="hw">
        <Combo label={label} hint={hint} button="Look up" options={options} typed={typed} setTyped={setTyped} onPick={(o) => show(o.label)}
          onFree={(t) => router.push(jobsHref(t))} note={typed.trim() && !options.length ? `Press Enter to search every job post for “${typed.trim()}”.` : undefined} />
        <p className="sugt">Popular searches</p>
        <div className="sug" role="group" aria-label="Popular searches">
          {suggested.map((n) => <button key={n} type="button" aria-pressed={pick.key === pickFor(n).key} onClick={() => show(n)}>{view(n)}</button>)}
        </div>
      </div>
      <div className="bx res" ref={results}>
        <div className="sq"><span>{sentence} <mark>{pick.q && toolLogo(pick.q) ? <Name>{pick.label}</Name> : pick.label}</mark></span></div>
        <Matches pick={pick} now={now} max={5} />
      </div>
      {children}
    </>
  );
}
