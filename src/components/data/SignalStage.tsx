"use client";

import { Zap } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PauseButton } from "@/components/home/Hero";
import { usePaused } from "@/components/home/motion";
import { Logo, Marked } from "@/components/home/parts";
import type { Quote } from "@/lib/home/signals";

export type Scene = { name: string; means: string; company: string; logo: string | null; title: string; job: string | null; quote: Quote | null };

// A real job post, the signal it holds and what it may mean, one under the other. With several scenes it moves on by
// itself every few seconds; it waits while someone points at it, uses it or has motion paused.
export function SignalStage({ scenes }: { scenes: Scene[] }) {
  const paused = usePaused();
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (paused || held || scenes.length < 2) return;
    const t = setTimeout(() => setAt((i) => (i + 1) % scenes.length), 5200);
    return () => clearTimeout(t);
  }, [at, paused, held, scenes.length]);
  if (!scenes.length) return null;
  return (
    <div className={`stg ${paused ? "paused" : ""}`} onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div className="scs">
        {scenes.map((s, i) => (
          <div key={s.name} className="scn" data-on={i === at} inert={i !== at}>
            <div className="pst">
              <p className="who"><Logo name={s.company} src={s.logo} /><span><b>{s.company}</b><small>{s.job ? "From a live job post" : "From its newest job posts"}</small></span></p>
              <p className="ttl">{s.job ? <Link href={`/jobs/${s.job}`} prefetch={false}>{s.title}</Link> : s.title}</p>
              {s.quote ? <p className="qt"><Marked quote={s.quote} /></p> : null}
            </div>
            <span className="con" aria-hidden />
            <p className="pil"><Zap size={16} aria-hidden />{s.name}</p>
            <span className="con" aria-hidden />
            <p className="mea"><small>What it may mean</small>{s.means}</p>
          </div>
        ))}
      </div>
      <div className="stf">
        {scenes.length > 1 ? <div className="dts">{scenes.map((s, i) => <button key={s.name} type="button" aria-label={`Show example: ${s.name}`} aria-current={i === at} onClick={() => setAt(i)} />)}</div> : <span />}
        <PauseButton />
      </div>
    </div>
  );
}
