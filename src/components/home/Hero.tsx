"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { setPaused, usePaused } from "./motion";

const WORDS = ["sales teams", "agencies", "recruiters", "investors", "your product"];

// The word that changes in the main heading. Screen readers get the full list once instead.
export function ChangingWord() {
  const paused = usePaused();
  const [at, setAt] = useState(0);
  const [out, setOut] = useState(false);
  useEffect(() => {
    if (paused) return;
    let swap: ReturnType<typeof setTimeout>;
    const every = setInterval(() => {
      setOut(true);
      swap = setTimeout(() => { setAt((n) => (n + 1) % WORDS.length); setOut(false); }, 260);
    }, 2800);
    return () => { clearInterval(every); clearTimeout(swap); };
  }, [paused]);
  return (
    <>
      <span className="rot" aria-hidden><span className={out ? "out" : ""}>{WORDS[at]}</span></span>
      <span className="sr-only">sales teams, agencies, recruiters and investors</span>
    </>
  );
}

// The five ways to use the data. They take turns by themselves until someone points at, focuses or picks one.
export function UseTabs({ tabs }: { tabs: { name: string; icon: ReactNode; panel: ReactNode }[] }) {
  const paused = usePaused();
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const turning = auto && !paused;
  useEffect(() => {
    if (!turning) return;
    const every = setInterval(() => { if (window.innerWidth > 900 && !document.hidden) setAt((n) => (n + 1) % tabs.length); }, 9000);
    return () => clearInterval(every);
  }, [turning, tabs.length]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = (at + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    setAt(next);
    buttons.current[next]?.focus({ preventScroll: true });
  };
  return (
    <div className={turning ? "auto" : ""} onFocus={() => setAuto(false)} id="find">
      <div className="tb">
        <div role="tablist" aria-label="Ways to use Ocelot" onKeyDown={onKey}>
          {tabs.map((t, i) => (
            <button key={t.name} ref={(el) => { buttons.current[i] = el; }} type="button" role="tab" id={`use-${i}`} aria-controls={`use-panel-${i}`}
              aria-selected={i === at} tabIndex={i === at ? 0 : -1} onClick={() => { setAuto(false); setAt(i); }}>
              {t.icon}{t.name}
            </button>
          ))}
        </div>
        <PauseButton />
      </div>
      <div className="pn" onPointerOver={() => setAuto(false)}>
        {tabs.map((t, i) => <section key={t.name} role="tabpanel" id={`use-panel-${i}`} aria-labelledby={`use-${i}`} inert={i !== at}>{t.panel}</section>)}
      </div>
    </div>
  );
}

export function PauseButton() {
  const paused = usePaused();
  const label = paused ? "Play motion" : "Pause motion";
  return <button type="button" className="ps" aria-label={label} title={label} onClick={() => setPaused(!paused)}>{paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}</button>;
}

// The row of job board systems, moving slowly past.
export function Marquee({ children }: { children: ReactNode }) {
  const paused = usePaused();
  return <div className={`mq ${paused ? "paused" : ""}`}><div>{children}</div></div>;
}

// The slanted sheet of rows behind the heading.
export function Sheet() {
  const paused = usePaused();
  return (
    <div className={`fl3 ${paused ? "paused" : ""}`} aria-hidden>
      <div className="pl"><div>
        {Array.from({ length: 144 }, (_, i) => {
          const n = i % 36;
          const widths = [30, 50 + ((n * 17) % 45), 40 + ((n * 29) % 55), 30 + ((n * 13) % 40), 25 + ((n * 23) % 50), 40 + ((n * 31) % 50), 35 + ((n * 19) % 50)];
          return <p key={i} className={n === 9 || n === 24 ? "hl" : ""}>{widths.map((w, k) => <i key={k} style={{ width: `${w}%` }} />)}</p>;
        })}
      </div></div>
    </div>
  );
}
