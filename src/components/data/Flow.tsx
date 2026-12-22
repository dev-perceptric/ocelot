"use client";

import { usePaused } from "@/components/home/motion";
import { Name } from "@/components/home/parts";
import { BOARDS } from "@/lib/home/signals";

const X = [40, 120, 200, 280, 360, 440];
const line = (x: number) => `M${x} 0 C${x} 90 240 70 240 178`;

// Job posts running down from the systems companies hire with, into one place. Drawn for the jobs data page.
export function Flow() {
  const paused = usePaused();
  return (
    <div className={`flow ${paused ? "paused" : ""}`} aria-hidden>
      <div className="flb">{BOARDS.slice(0, 11).map((b) => <span key={b.name}><Name>{b.name}</Name></span>)}<span>+{BOARDS.length - 11} more</span></div>
      <svg viewBox="0 0 480 300" focusable="false">
        {X.map((x) => <path key={x} d={line(x)} className="pth" />)}
        <path d="M240 236 V300" className="pth" />
        {X.map((x, i) => [0, 1].map((k) => (
          <rect key={`${x}${k}`} x={-11} y={-7} width={22} height={14} rx={3} className={i === 2 && k === 0 ? "post y" : "post"}
            style={{ offsetPath: `path("${line(x)}")`, animationDelay: `${-(i * 0.83 + k * 2.6)}s` }} />
        )))}
        <rect x={206} y={170} width={68} height={68} rx={12} className="box" />
        <circle cx={240} cy={204} r={15} className="ring" />
      </svg>
      <p className="flo">One list of live jobs, each shown once</p>
    </div>
  );
}
