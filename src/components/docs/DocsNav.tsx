"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { inputClass } from "@/components/ui";
import type { Found } from "@/lib/apiDocs/content";
import { find } from "@/lib/apiDocs/find";
import { GROUPS, pathOf } from "@/lib/apiDocs/pages";

// The docs' menu, next to the page on wide screens and behind a button on small ones, with the search box on top.
export function DocsNav() {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null); // The page it was opened on, so going to another one closes it.
  const open = openOn === path;
  const side = useRef<HTMLDivElement>(null);
  // Brings the open page into view in a long menu, without moving the page itself.
  useEffect(() => {
    const box = side.current, link = box?.querySelector<HTMLElement>("[aria-current=page]");
    if (!box || !link || box.scrollHeight <= box.clientHeight) return;
    const from = link.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (from < 0 || from > box.clientHeight - 60) box.scrollTop += from - box.clientHeight / 2;
  }, [path]);
  return (
    <div ref={side} className="flex flex-col gap-3 lg:sticky lg:top-0 lg:z-20 lg:-ml-1.5 lg:max-h-screen lg:overflow-y-auto lg:py-8 lg:pl-1.5 lg:pr-2">
      <DocsSearch />
      <button type="button" aria-expanded={open} aria-controls="docs-menu" onClick={() => setOpenOn(open ? null : path)}
        className="flex min-h-12 items-center justify-between gap-2 border border-border px-4 font-bold rounded-[var(--radius-control)] lg:hidden">
        Docs menu <ChevronDown size={18} aria-hidden className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <nav id="docs-menu" aria-label="Docs" className={`${open ? "flex" : "hidden"} flex-col gap-6 pt-2 lg:flex`}>
        {GROUPS.map((g) => (
          <div key={g.name}>
            <h2 className="px-3 text-meta font-bold">{g.name}</h2>
            <ul className="mt-1">
              {g.pages.map((p) => {
                const href = pathOf(p.slug);
                return (
                  <li key={p.slug}>
                    <Link href={href} prefetch={false} aria-current={path === href ? "page" : undefined}
                      className="flex min-h-11 items-center px-3 text-meta text-muted hover:bg-canvas hover:text-ink aria-[current]:bg-brand aria-[current]:font-bold aria-[current]:text-ink rounded-[var(--radius-control)] -outline-offset-2 lg:min-h-8 lg:py-1">{p.menu}</Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

// Looks through every page, heading, filter, field and error. The list is asked for when someone first uses the box.
function DocsSearch() {
  const [all, setAll] = useState<Found[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const asked = useRef(false), box = useRef<HTMLDivElement>(null);
  const id = useId(), router = useRouter();
  const load = () => {
    setOpen(true);
    if (asked.current) return;
    asked.current = true;
    fetch("/docs/api/search.json").then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<Found[]>; }).then((list) => { setAll(list); setFailed(false); }).catch(() => { asked.current = false; setFailed(true); });
  };
  const found = all ? find(all, q) : [], shown = open && q.trim().length > 1;
  const close = () => { setOpen(false); setQ(""); setAt(0); };
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") { if (shown) e.preventDefault(); close(); return; }
    if (!shown || !found.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length); }
    if (e.key === "Enter") { e.preventDefault(); router.push(found[at].u); close(); }
  };
  const said = !all ? (failed ? "Search didn't load. Check your connection and try again." : "One moment.") : found.length ? `${found.length} ${found.length === 1 ? "result" : "results"}` : `Nothing here has "${q.trim()}". A shorter word may help.`;
  return (
    <div ref={box} className="relative" onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={`${id}-q`} className="sr-only">Search the docs</label>
      <Search size={18} aria-hidden className="pointer-events-none absolute left-3 top-[15px] text-muted" />
      <input id={`${id}-q`} type="search" role="combobox" autoComplete="off" placeholder="Search the docs" value={q} aria-expanded={shown && found.length > 0} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={shown && found[at] ? `${id}-${at}` : undefined} onFocus={load} onKeyDown={keys} onChange={(e) => { setQ(e.target.value); setAt(0); load(); }} className={`${inputClass} pl-10`} />
      <p className="sr-only" role="status">{shown ? said : ""}</p>
      {shown ? (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-[60vh] overflow-y-auto border border-border bg-surface p-1 shadow-lg rounded-[var(--radius-card)] lg:fixed lg:inset-x-auto lg:top-auto lg:w-[420px]">
          {found.length ? (
            <ul id={`${id}-list`} role="listbox" aria-label="Search results">
              {found.map((f, i) => (
                <li key={`${f.u} ${f.p}`} id={`${id}-${i}`} role="option" aria-selected={i === at}>
                  <Link href={f.u} prefetch={false} tabIndex={-1} onClick={close} onPointerMove={() => setAt(i)} className={`block px-3 py-2 rounded-[var(--radius-control)] ${i === at ? "bg-canvas" : ""}`}>
                    <span className="block break-words font-bold">{f.t}</span><span className="block text-meta text-muted">{f.p}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="px-3 py-2 text-meta text-muted">{said}</p>}
        </div>
      ) : null}
    </div>
  );
}
