"use client";

import { Bell, Briefcase, ChevronDown, CodeXml, Database, Layers, Menu as MenuIcon, Search, TrendingUp, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SignalIcon } from "@/components/data/SignalIcon";
import { SolutionIcon } from "@/components/data/SolutionIcon";
import { API_START, DATA_PACKS } from "@/lib/dataPacks";
import { dollars, PACKAGES } from "@/lib/packages";
import { GROUPS, SOLUTIONS } from "@/lib/solutions";
import { SIGNAL_GROUPS } from "@/lib/signalPages";

// The menus in the site header: Data, Solutions, Signals and Pricing open a panel, Job board and Post a job are plain links.
// On small screens they all fold into one Menu button.
type Counts = { jobs: number; tools: number; topics: number };
const DATA: { href: string; icon: typeof Layers; name: string; line: string; count: keyof Counts; unit: string; search: string; api: string; signals: string }[] = [
  { href: "/data/jobs", icon: Briefcase, name: "Jobs", line: "Open jobs from company career pages, each shown once", count: "jobs", unit: "live jobs", search: "/jobs", api: "/docs/api/search-jobs", signals: "/signals#hiring" },
  { href: "/data/tech-stack", icon: Layers, name: "Tech stacks", line: "The tools that companies name in their job posts", count: "tools", unit: "tool mentions", search: "/data/tech-stack#look", api: "/docs/api/search-companies", signals: "/signals#tools" },
  { href: "/data/buying-signals", icon: TrendingUp, name: "Buying signals", line: "Projects and plans that companies are hiring for", count: "topics", unit: "topic mentions", search: "/data/buying-signals#look", api: "/docs/api/tools-and-topics", signals: "/signals#plans" },
];
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
const tile = "flex size-9 shrink-0 items-center justify-center border border-line bg-tint rounded-[var(--radius-control)]";
const chip = "inline-flex min-h-11 items-center gap-1.5 border border-border px-3 text-meta font-bold hover:border-ink rounded-[var(--radius-control)] lg:min-h-9";

function DataPanel({ counts, shut }: { counts: Counts | null; shut: () => void }) {
  return (
    <div className="flex flex-col gap-3 bg-surface py-2 lg:w-[560px] lg:border lg:border-border lg:p-3 lg:shadow-lg lg:rounded-[var(--radius-card)]">
      {DATA.map(({ href, icon: Icon, name, line, count, unit, search, api, signals }) => (
        <div key={name} className="border border-border rounded-[var(--radius-card)]">
          <Link href={href} onClick={shut} className="flex items-center gap-3 border-b border-line p-3 hover:bg-canvas rounded-t-[var(--radius-card)]">
            <span className={tile}><Icon size={18} aria-hidden /></span>
            <span className="min-w-0 flex-1"><span className="block font-bold">{name}</span><span className="block text-meta text-muted">{line}</span></span>
            <span className="min-w-[92px] text-right">{counts?.[count] ? <><span className="block font-black">{short(counts[count])}</span><span className="block text-meta text-muted">{unit}</span></> : null}</span>
          </Link>
          <div className="flex flex-wrap gap-2 p-3">
            <Link href={search} onClick={shut} className={chip} aria-label={`${name}: search`}><Search size={16} aria-hidden />Search</Link>
            <Link href={api} onClick={shut} prefetch={false} className={chip} aria-label={`${name}: API docs`}><CodeXml size={16} aria-hidden />API</Link>
            <Link href="/early-access?use=datasets" onClick={shut} className={chip} aria-label={`${name}: ask about datasets`}><Database size={16} aria-hidden />Dataset</Link>
            <Link href={signals} onClick={shut} className={chip} aria-label={`${name}: signals`}><Bell size={16} aria-hidden />Signals</Link>
          </div>
        </div>
      ))}
      <p className="px-1 text-meta text-muted">The API links open its docs. Datasets are still being built, so those open a form where you can tell us what you need.</p>
    </div>
  );
}

function SolutionsPanel({ shut }: { shut: () => void }) {
  return (
    <div className="grid gap-x-2 bg-surface py-2 lg:grid-cols-3 lg:border lg:border-border lg:p-4 lg:shadow-lg lg:rounded-[var(--radius-card)]">
      {GROUPS.map((g, i) => (
        <div key={g.key} className={`flex flex-col ${i ? "border-line max-lg:mt-2 max-lg:border-t max-lg:pt-2 lg:border-l lg:pl-2" : ""}`}>
          <p className="px-2.5 pb-1 pt-1 font-bold">{g.name}</p>
          {SOLUTIONS.filter((s) => s.group === g.key).map((s) => (
            <Link key={s.slug} href={`/solutions/${s.slug}`} onClick={shut} prefetch={false} className="flex items-center gap-3 p-2.5 hover:bg-canvas rounded-[var(--radius-control)]">
              <span className={tile}><SolutionIcon slug={s.slug} /></span>
              <span><span className="block font-bold">{s.name}</span><span className="block text-meta text-muted">{s.line}</span></span>
            </Link>
          ))}
          <Link href={`/solutions#${g.key}`} onClick={shut} className="mt-auto flex min-h-11 items-center px-2.5 font-bold underline underline-offset-4 hover:bg-canvas rounded-[var(--radius-control)]">{g.all}</Link>
        </div>
      ))}
    </div>
  );
}

function SignalsPanel({ shut }: { shut: () => void }) {
  return (
    <div className="bg-surface py-1 lg:w-[380px] lg:border lg:border-border lg:p-3 lg:shadow-lg lg:rounded-[var(--radius-card)]">
      {SIGNAL_GROUPS.map((g) => (
        <Link key={g.key} href={`/signals#${g.key}`} onClick={shut} className="flex items-center gap-3 p-2.5 hover:bg-canvas rounded-[var(--radius-control)]">
          <span className={tile}><SignalIcon slug={g.key} /></span>
          <span><span className="block font-bold">{g.name}</span><span className="block text-meta text-muted">{g.short}</span></span>
        </Link>
      ))}
      <Link href="/signals" onClick={shut} className="flex min-h-11 items-center px-2.5 font-bold underline underline-offset-4 hover:bg-canvas rounded-[var(--radius-control)]">All signals</Link>
    </div>
  );
}

const PRICES = [
  { href: "/pricing", icon: CodeXml, name: "API", line: `Job and company data, packs from ${dollars(DATA_PACKS[0].cents)}` },
  { href: "/post-a-job", icon: Briefcase, name: "Job posting", line: `For employers, from ${dollars(PACKAGES.standard.cents)} per job` },
];

function PricingPanel({ shut }: { shut: () => void }) {
  return (
    <div className="bg-surface py-1 lg:w-[340px] lg:border lg:border-border lg:p-3 lg:shadow-lg lg:rounded-[var(--radius-card)]">
      {PRICES.map(({ href, icon: Icon, name, line }) => (
        <Link key={href} href={href} onClick={shut} className="flex items-center gap-3 p-2.5 hover:bg-canvas rounded-[var(--radius-control)]">
          <span className={tile}><Icon size={18} aria-hidden /></span>
          <span><span className="block font-bold">{name}</span><span className="block text-meta text-muted">{line}</span></span>
        </Link>
      ))}
    </div>
  );
}

const MENUS = ["Data", "Solutions", "Signals", "Pricing"] as const;

export function SiteMenu() {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [folded, setFolded] = useState(true);
  const nav = useRef<HTMLDivElement>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const asked = useRef(false);
  const shut = () => { setOpen(null); setFolded(true); };

  // The numbers are asked for when the Data menu first opens, so no page waits for them.
  useEffect(() => {
    if (open !== "Data" || asked.current) return;
    asked.current = true;
    fetch("/api/home/counts").then((r) => (r.ok ? r.json() as Promise<Counts> : null)).then(setCounts).catch(() => { asked.current = false; });
  }, [open]);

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

  const link = "flex min-h-11 items-center whitespace-nowrap px-3 font-bold hover:bg-canvas rounded-[var(--radius-control)] lg:max-xl:px-2";
  const onJobs = path === "/jobs" || path.startsWith("/jobs/");
  return (
    <div ref={nav} className="order-last lg:order-none">
      <button type="button" aria-expanded={!folded} aria-controls="site-menu" aria-label={folded ? "Open menu" : "Close menu"} onClick={() => { setFolded(!folded); setOpen(null); }}
        className="flex size-11 items-center justify-center hover:bg-canvas rounded-[var(--radius-control)] lg:hidden">
        {folded ? <MenuIcon size={22} aria-hidden /> : <X size={22} aria-hidden />}
      </button>
      <nav id="site-menu" aria-label="Main"
        className={`${folded ? "hidden" : "flex"} absolute inset-x-0 top-full z-40 max-h-[80vh] flex-col overflow-y-auto border-b border-border bg-surface px-5 pb-5 lg:static lg:flex lg:max-h-none lg:flex-row xl:gap-1 lg:overflow-visible lg:border-0 lg:p-0`}>
        {MENUS.map((m) => (
          <div key={m} className={m === "Solutions" ? "" : "lg:relative"}
            onPointerEnter={(e) => { if (e.pointerType === "mouse" && window.innerWidth >= 1024) setOpen(m); }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse" && window.innerWidth >= 1024) setOpen(null); }}>
            <button type="button" aria-expanded={open === m} onClick={(e) => { const mouse = (e.nativeEvent as PointerEvent).pointerType === "mouse" && window.innerWidth >= 1024; setOpen(open === m && !mouse ? null : m); }} className={`${link} w-full justify-between gap-1.5 ${m === "Pricing" && path === "/pricing" ? "bg-brand!" : "aria-expanded:bg-canvas"}`}>
              {m} <ChevronDown size={16} aria-hidden className={`transition-transform ${open === m ? "rotate-180" : ""}`} />
            </button>
            {/* The space above each panel belongs to it, so the pointer can cross from the button without closing it. */}
            <div className={`${open === m ? "" : "hidden"} lg:absolute lg:z-50 lg:pt-2 ${m === "Solutions" ? "lg:inset-x-0 lg:top-[56px] lg:mx-auto lg:max-w-[1160px] lg:px-5" : "lg:left-0 lg:top-full"}`}>
              {m === "Data" ? <DataPanel counts={counts} shut={shut} /> : m === "Solutions" ? <SolutionsPanel shut={shut} /> : m === "Signals" ? <SignalsPanel shut={shut} /> : <PricingPanel shut={shut} />}
            </div>
          </div>
        ))}
        <Link href="/jobs" onClick={shut} aria-current={onJobs ? "page" : undefined} className={`${link} aria-[current]:bg-brand`}>Job board</Link>
        <Link href="/post-a-job" onClick={shut} aria-current={path === "/post-a-job" ? "page" : undefined} className={`${link} aria-[current]:bg-brand`}>Post a job</Link>
        <Link href={API_START} onClick={shut} className="mt-2 flex min-h-11 items-center justify-center bg-brand px-3 font-bold rounded-[var(--radius-control)] sm:hidden">Get API access</Link>
      </nav>
    </div>
  );
}
