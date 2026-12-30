"use client";

import { useEffect, useState } from "react";

type Head = { id: string; text: string; sub: boolean };

function List({ heads, now, onPick }: { heads: Head[]; now: string; onPick?: () => void }) {
  return (
    <ul className="border-l border-border">
      {heads.map((h) => (
        <li key={h.id}><a href={`#${h.id}`} onClick={onPick} aria-current={now === h.id ? "location" : undefined}
          className={`-ml-px block border-l-[3px] py-1.5 text-meta hover:text-ink ${h.sub ? "pl-7" : "pl-4"} ${now === h.id ? "border-brand font-bold text-ink" : "border-transparent text-muted"}`}>{h.text}</a></li>
      ))}
    </ul>
  );
}

// "Jump to": the post's headings, with the one being read marked. It stays at the side on wide screens, and folds into a
// menu above the words on small ones.
export function Contents({ heads }: { heads: Head[] }) {
  const [now, setNow] = useState(""), [open, setOpen] = useState(false);
  useEffect(() => {
    let frame = 0;
    const look = () => { frame = 0; setNow(heads.filter((h) => (document.getElementById(h.id)?.getBoundingClientRect().top ?? Infinity) < 140).at(-1)?.id ?? ""); };
    const onScroll = () => { frame ||= requestAnimationFrame(look); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [heads]);
  return (
    <>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="border border-border bg-surface rounded-[var(--radius-card)] lg:hidden">
        <summary className="cursor-pointer px-4 py-3 font-bold">Jump to</summary>
        <nav aria-label="In this guide" className="px-4 pb-4"><List heads={heads} now={now} onPick={() => setOpen(false)} /></nav>
      </details>
      <nav aria-label="In this guide" className="sticky top-6 hidden max-h-[calc(100vh-48px)] overflow-y-auto pb-6 lg:block">
        <h2 className="mb-3 text-meta font-bold">Jump to</h2>
        <List heads={heads} now={now} />
      </nav>
    </>
  );
}
