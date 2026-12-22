"use client";

import { Briefcase, Building2, ChartColumn, ChevronDown, Flag, Grid2x2, Layers, Megaphone, Menu as MenuIcon, Target, TrendingUp, UserPlus, Users, Wrench, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// The menus in the site header: Data, Solutions and Signals open a panel, Job board and Post a job are plain links.
// On small screens they all fold into one Menu button.
type Item = { href: string; icon: typeof Layers; name: string; line: string };
const MENUS: { name: string; groups: { title?: string; items: Item[] }[] }[] = [
  { name: "Data", groups: [{ items: [
    { href: "/jobs", icon: Briefcase, name: "Jobs", line: "Open jobs from company career pages" },
    { href: "/companies", icon: Building2, name: "Companies", line: "Everyone hiring right now" },
    { href: "/#numbers", icon: Wrench, name: "Tools and topics", line: "What job posts talk about most" },
    { href: "/#ways", icon: Grid2x2, name: "API and datasets", line: "In the works, with early access" },
  ] }] },
  { name: "Solutions", groups: [
    { title: "What you want to do", items: [
      { href: "/#find", icon: Target, name: "Find customers", line: "Companies that need what you sell" },
      { href: "/#numbers", icon: ChartColumn, name: "Study a market", line: "What companies use and plan" },
      { href: "/#ways", icon: Layers, name: "Add it to your product", line: "Hiring data under your brand" },
    ] },
    { title: "Who you are", items: [
      { href: "/#who", icon: Megaphone, name: "Agencies", line: "Find clients for your services" },
      { href: "/#who", icon: Users, name: "Recruiters", line: "Spot roles you can fill" },
      { href: "/#who", icon: TrendingUp, name: "Investors", line: "Follow how companies grow" },
    ] },
  ] },
  { name: "Signals", groups: [{ items: [
    { href: "/?signal=hubspot#find", icon: Layers, name: "Tools", line: "The tools a job post names" },
    { href: "/?signal=team-sales#find", icon: Briefcase, name: "Hiring", line: "The teams that are growing" },
    { href: "/?signal=first-sales-hire#find", icon: UserPlus, name: "First hires", line: "New roles, new needs" },
    { href: "/?signal=soc-2#find", icon: Flag, name: "Projects", line: "Work a company describes" },
  ] }] },
];

export function SiteMenu() {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [folded, setFolded] = useState(true);
  const nav = useRef<HTMLDivElement>(null);
  const shut = () => { setOpen(null); setFolded(true); };

  useEffect(() => {
    if (!open && folded) return;
    const away = (e: PointerEvent) => { if (!nav.current?.contains(e.target as Node)) shut(); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      nav.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      shut();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open, folded]);

  const link = "flex min-h-11 items-center whitespace-nowrap px-3 font-bold hover:bg-canvas rounded-[var(--radius-control)]";
  const onJobs = path === "/jobs" || path.startsWith("/jobs/");
  return (
    <div ref={nav} className="order-last lg:order-none">
      <button type="button" aria-expanded={!folded} aria-controls="site-menu" aria-label={folded ? "Open menu" : "Close menu"} onClick={() => { setFolded(!folded); setOpen(null); }}
        className="flex size-11 items-center justify-center hover:bg-canvas rounded-[var(--radius-control)] lg:hidden">
        {folded ? <MenuIcon size={22} aria-hidden /> : <X size={22} aria-hidden />}
      </button>
      <nav id="site-menu" aria-label="Main"
        className={`${folded ? "hidden" : "flex"} absolute inset-x-0 top-full z-40 max-h-[80vh] flex-col overflow-y-auto border-b border-border bg-surface px-5 pb-5 lg:static lg:flex lg:max-h-none lg:flex-row lg:gap-1 lg:overflow-visible lg:border-0 lg:p-0`}>
        {MENUS.map((m) => (
          <div key={m.name} className="lg:relative"
            onPointerEnter={(e) => { if (e.pointerType === "mouse" && window.innerWidth >= 1024) setOpen(m.name); }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse" && window.innerWidth >= 1024) setOpen(null); }}>
            <button type="button" aria-expanded={open === m.name} onClick={(e) => { const mouse = (e.nativeEvent as PointerEvent).pointerType === "mouse" && window.innerWidth >= 1024; setOpen(open === m.name && !mouse ? null : m.name); }} className={`${link} w-full justify-between gap-1.5 aria-expanded:bg-canvas`}>
              {m.name} <ChevronDown size={16} aria-hidden className={`transition-transform ${open === m.name ? "rotate-180" : ""}`} />
            </button>
            <div className={`${open === m.name ? "" : "hidden"} lg:absolute lg:left-0 lg:top-full lg:pt-2`}>
              <div className={`grid gap-x-3 border-border bg-surface py-1 lg:border lg:p-3 lg:shadow-lg lg:rounded-[var(--radius-card)] ${m.groups.length > 1 ? "lg:w-[620px] lg:grid-cols-2" : "lg:w-[340px]"}`}>
                {m.groups.map((g, i) => (
                  <div key={i}>
                    {g.title ? <p className="px-2.5 pb-1 pt-2 text-meta font-bold">{g.title}</p> : null}
                    {g.items.map(({ href, icon: Icon, name, line }) => (
                      <Link key={name} href={href} onClick={shut} className="grid grid-cols-[36px_1fr] items-center gap-3 p-2.5 hover:bg-canvas rounded-[var(--radius-control)]">
                        <span className="flex size-9 items-center justify-center border border-line bg-tint rounded-[var(--radius-control)]"><Icon size={18} aria-hidden /></span>
                        <span><span className="block font-bold">{name}</span><span className="block text-meta text-muted">{line}</span></span>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
        <Link href="/jobs" onClick={shut} aria-current={onJobs ? "page" : undefined} className={`${link} aria-[current]:bg-brand`}>Job board</Link>
        <Link href="/pricing" onClick={shut} aria-current={path === "/pricing" ? "page" : undefined} className={`${link} aria-[current]:bg-brand`}>Post a job</Link>
        <Link href="/early-access" onClick={shut} className="mt-2 flex min-h-11 items-center justify-center bg-brand px-3 font-bold rounded-[var(--radius-control)] sm:hidden">Get early access</Link>
      </nav>
    </div>
  );
}
