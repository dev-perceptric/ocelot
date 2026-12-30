"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import type { Card } from "@/lib/blog";
import { PostCard } from "./Cards";

// Every guide, newest first, with a search box and topic buttons. It all happens in the browser, so the page can be made ahead of time.
export function BlogList({ cards, topics }: { cards: Card[]; topics: [string, string][] }) {
  const [words, setWords] = useState(""), [topic, setTopic] = useState("");
  const look = words.toLowerCase().split(/\s+/).filter(Boolean);
  const found = cards.filter((c) => (!topic || c.topic === topic) && look.every((w) => `${c.title} ${c.description} ${c.kind}`.toLowerCase().includes(w)));
  const plain = !topic && !look.length;
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div role="group" aria-label="Topic" className="flex flex-wrap gap-2">
          {[["", "All guides"], ...topics].map(([key, name]) => (
            <button key={key} type="button" aria-pressed={topic === key} onClick={() => setTopic(key)} className="min-h-11 border border-border bg-surface px-4 text-[15px] font-bold rounded-[var(--radius-control)] hover:border-ink aria-pressed:border-ink aria-pressed:bg-brand">{name}</button>
          ))}
        </div>
        <p aria-live="polite" className="text-meta text-muted">{found.length} {found.length === 1 ? "guide" : "guides"}</p>
        <label className="flex min-h-11 w-full items-center gap-2.5 border border-input-border bg-surface px-3.5 rounded-[var(--radius-control)] focus-within:border-ink focus-within:outline-2 focus-within:outline-ink sm:ml-auto sm:w-[320px]">
          <Search size={18} aria-hidden className="shrink-0 text-muted" /><span className="sr-only">Search guides</span>
          <input type="search" value={words} onChange={(e) => setWords(e.target.value)} placeholder="Search guides" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted focus-visible:shadow-none focus-visible:outline-none" />
        </label>
      </div>
      {found.length ? (
        <ul className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {found.map((c, i) => <li key={c.slug} className={plain && !i ? "md:col-span-2 lg:col-span-3" : ""}><PostCard card={c} big={plain && !i} /></li>)}
        </ul>
      ) : (
        <div className="mt-8 border border-border bg-canvas px-6 py-12 text-center rounded-[var(--radius-card)]">
          <p className="text-card font-black">No guides match yet</p>
          <p className="mt-2 text-muted">Try a shorter word, or the name of one tool.</p>
          <button type="button" onClick={() => { setWords(""); setTopic(""); }} className="mt-4 min-h-11 font-bold underline underline-offset-4">Show all guides</button>
        </div>
      )}
    </>
  );
}
