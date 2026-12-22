"use client";

import { Check, CodeXml, Database } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { DATA_PACKS, FREE_JOBS, PACK_MONTHS, perThousand } from "@/lib/dataPacks";
import { dollars } from "@/lib/packages";

// The price slider on /pricing. Its stops are the free account, each pack, and "more than the biggest pack".
const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 1000 ? `${x / 1000}k` : String(x));
const top = DATA_PACKS[DATA_PACKS.length - 1];
const STOPS = [
  { label: "Free", under: "$0", said: `${FREE_JOBS} jobs a month, free` },
  ...DATA_PACKS.map((p) => ({ label: short(p.credits), under: dollars(p.cents), said: `${n(p.credits)} jobs for ${dollars(p.cents)}` })),
  { label: `${short(top.credits)}+`, under: "Ask us", said: `More than ${n(top.credits)} jobs, ask us` },
];
const LAST = STOPS.length - 1;
const TABS = [{ key: "api", name: "Jobs API", icon: CodeXml }, { key: "datasets", name: "Datasets", icon: Database }] as const;

// open: anyone can make an account. sales: packs can be bought. Until then, the buttons ask for early access.
export function PricePicker({ open, sales }: { open: boolean; sales: boolean }) {
  const [tab, setTab] = useState(0);
  const [at, setAt] = useState(1);
  const tabs = useRef<HTMLDivElement>(null);
  const pack = at > 0 && at < LAST ? DATA_PACKS[at - 1] : null;
  const free = at === 0;
  const go = !free && !pack ? { href: "/early-access?use=datasets", label: "Tell us your plan" }
    : free && open ? { href: "/data/account", label: "Start for free" }
      : pack && sales ? { href: `/data/account/credits?pack=${pack.credits}`, label: "Buy credits" }
        : { href: "/early-access?use=api", label: "Get early access" };

  const move = (e: KeyboardEvent) => {
    const to = e.key === "ArrowRight" ? (tab + 1) % TABS.length : e.key === "ArrowLeft" ? (tab + TABS.length - 1) % TABS.length : null;
    if (to === null) return;
    setTab(to);
    tabs.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[to]?.focus();
  };

  const included = [
    "Search live jobs with every filter, from country to pay",
    "Company details with each job, and a link to the original post",
    "Count how many jobs match before you use a credit",
    "Check up to 1,000 of your jobs at once to see which have closed",
    free ? "2 calls a second, up to 500 calls a day" : "5 calls a second, with no daily limit",
    "Up to 100 jobs in each answer, for as many pages as you need",
    "Up to 5 keys, so each of your projects can have its own",
  ];

  return (
    <div className="pc">
      <div role="tablist" aria-label="What you'd like prices for" className="pct" ref={tabs} onKeyDown={move}>
        {TABS.map(({ key, name, icon: Icon }, i) => (
          <button key={key} type="button" role="tab" id={`price-tab-${key}`} aria-controls={`price-${key}`} aria-selected={tab === i} tabIndex={tab === i ? 0 : -1} onClick={() => setTab(i)}>
            <Icon size={20} aria-hidden /> {name}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="price-api" aria-labelledby="price-tab-api" hidden={tab !== 0} className="pcb">
        <div className="pcl">
          <div className="pch">
            <p><b>{free ? n(FREE_JOBS) : pack ? n(pack.credits) : `${n(top.credits)}+`}</b> {free ? "jobs a month" : "jobs"}</p>
            {pack ? <p className="ea">{perThousand(pack)} per 1,000 jobs</p> : null}
          </div>
          <input type="range" min={0} max={LAST} step={1} value={at} onChange={(e) => setAt(Number(e.target.value))}
            aria-label="How many jobs you need" aria-valuetext={STOPS[at].said} style={{ "--p": at / LAST } as CSSProperties} />
          {/* The same stops as the slider, for people who'd rather click one. The slider itself covers keyboards and screen readers. */}
          <div className="pcs" aria-hidden>
            {STOPS.map((s, i) => (
              <button key={s.label} type="button" tabIndex={-1} data-on={i === at || undefined} style={{ left: `${(i / LAST) * 100}%` }} onClick={() => setAt(i)}><b>{s.label}</b><span>{s.under}</span></button>
            ))}
          </div>
          <p className="pcn">
            {free ? "A fresh set of jobs arrives every month, so you can build something real before you pay. "
              : pack ? <>That&apos;s <b>{n(pack.credits)} new jobs</b>, on top of the {FREE_JOBS} you get free every month. </>
                : "Tell us what you have in mind, and we'll work out a price together. "}
            <a href="#credits">See how credits work</a>
          </p>
          <div className="pcp">
            <p className="v"><b>{free ? "$0" : pack ? dollars(pack.cents) : "Let's talk"}</b> {free ? "a month" : pack ? "one time" : null}</p>
            <div>
              <Link href={go.href} className="b p">{go.label}</Link>
              <p>{pack ? <>{sales ? null : <b>Not on sale yet. </b>}You&apos;ll pay once, and credits last {PACK_MONTHS} months.</> : free ? open ? "No card needed." : "Open to invited testers first. No card needed." : null}</p>
            </div>
          </div>
        </div>
        <div className="pcr">
          <h2>{free ? "Included for free" : "Included with every pack"}</h2>
          <ul>{included.map((x) => <li key={x}><Check size={20} strokeWidth={2.5} aria-hidden />{x}</li>)}</ul>
        </div>
      </div>

      <div role="tabpanel" id="price-datasets" aria-labelledby="price-tab-datasets" hidden={tab !== 1} className="pcb one">
        <div>
          <h2>Every job, as files you can download</h2>
          <p>Datasets are for studying a whole market at once. They&apos;re still a plan, so they don&apos;t have a price yet. If you tell us what you&apos;d use them for, it helps us build the right thing.</p>
          <Link href="/early-access?use=datasets" className="b k">Ask about datasets</Link>
        </div>
      </div>
    </div>
  );
}
