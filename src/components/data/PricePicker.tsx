"use client";

import { Check, CodeXml, Database } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { API_START, COMPANY_CREDITS, DATA_PACKS, FREE_JOBS, PACK_MONTHS, perThousand } from "@/lib/dataPacks";
import { dollars } from "@/lib/packages";

// The price slider on /pricing. Its stops are the free account, each pack, and "more than the biggest pack".
const n = (x: number) => x.toLocaleString("en-US");
const short = (x: number) => (x >= 1000 ? `${x / 1000}k` : String(x));
const top = DATA_PACKS[DATA_PACKS.length - 1];
const STOPS = [
  { label: "Free", under: "$0", said: `${FREE_JOBS} credits a month, free` },
  ...DATA_PACKS.map((p) => ({ label: short(p.credits), under: dollars(p.cents), said: `${n(p.credits)} credits for ${dollars(p.cents)}` })),
  { label: `${short(top.credits)}+`, under: "Ask us", said: `More than ${n(top.credits)} credits, ask us` },
];
const LAST = STOPS.length - 1;
const TABS = [{ key: "api", name: "API", icon: CodeXml }, { key: "datasets", name: "Datasets", icon: Database }] as const;

// What the credits buy, said both ways.
const worth = (credits: number) => <><b>{n(credits)} new jobs</b>, or <b>{n(Math.floor(credits / COMPANY_CREDITS))} companies</b> with their tools and buying signals, or any mix of the two</>;

// open: anyone can make an account. sales: packs can be bought. Until packs are on sale, the button starts a free account. While sign-ups are paused, it opens the form.
// tools, topics: how many Ocelot looks for. Passed in, so the full lists don't travel to the browser.
export function PricePicker({ open, sales, tools, topics }: { open: boolean; sales: boolean; tools: number; topics: number }) {
  const [tab, setTab] = useState(0);
  const [at, setAt] = useState(1);
  const tabs = useRef<HTMLDivElement>(null);
  const pack = at > 0 && at < LAST ? DATA_PACKS[at - 1] : null;
  const free = at === 0;
  const go = !free && !pack ? { href: "/early-access?use=datasets", label: "Tell us your plan" }
    : pack && sales ? { href: `/data/account/credits?pack=${pack.credits}`, label: "Buy credits" }
      : open ? { href: API_START, label: "Start for free" }
        : { href: "/early-access?use=api", label: "Tell me when it opens" };

  const move = (e: KeyboardEvent) => {
    const to = e.key === "ArrowRight" ? (tab + 1) % TABS.length : e.key === "ArrowLeft" ? (tab + TABS.length - 1) % TABS.length : null;
    if (to === null) return;
    setTab(to);
    tabs.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[to]?.focus();
  };

  const included = [
    "Search live jobs with every filter, from country to pay",
    "Find companies by the tools they use, what they're working on or who they're hiring",
    `Tech stacks from ${tools} tools, with the job post each one came from`,
    `${topics} topics and 6 buying signals, such as a first hire or a new leader`,
    "One credit balance for jobs and companies",
    "Count what matches for free before you use a credit",
    free ? "2 calls a second, up to 500 calls a day" : "5 calls a second, with no daily limit",
    "Up to 100 jobs or companies in each answer, for as many pages as you need",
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
            <p><b>{free ? n(FREE_JOBS) : pack ? n(pack.credits) : `${n(top.credits)}+`}</b> {free ? "credits a month" : "credits"}</p>
            {pack ? <p className="ea">{perThousand(pack)} per 1,000 credits</p> : null}
          </div>
          <input type="range" min={0} max={LAST} step={1} value={at} onChange={(e) => setAt(Number(e.target.value))}
            aria-label="How many credits you need" aria-valuetext={STOPS[at].said} style={{ "--p": at / LAST } as CSSProperties} />
          {/* The same stops as the slider, for people who'd rather click one. The slider itself covers keyboards and screen readers. */}
          <div className="pcs" aria-hidden>
            {STOPS.map((s, i) => (
              <button key={s.label} type="button" tabIndex={-1} data-on={i === at || undefined} style={{ left: `${(i / LAST) * 100}%` }} onClick={() => setAt(i)}><b>{s.label}</b><span>{s.under}</span></button>
            ))}
          </div>
          <p className="pcn">
            {free ? <>That&apos;s {worth(FREE_JOBS)}. You get new ones every month, so you can build something real before you pay. </>
              : pack ? <>That&apos;s {worth(pack.credits)}. You also get {FREE_JOBS} free credits every month. </>
                : "Tell us what you have in mind, and we'll work out a price together. "}
            <a href="#credits">See how credits work</a>
          </p>
          <div className="pcp">
            <p className="v"><b>{free ? "$0" : pack ? dollars(pack.cents) : "Let's talk"}</b> {free ? "a month" : pack ? "one time" : null}</p>
            <div>
              <Link href={go.href} className="b p">{go.label}</Link>
              <p>{pack ? <>{sales ? null : <b>{open ? "Not on sale yet, so start with the free credits. " : "Not on sale yet. "}</b>}You&apos;ll pay once, and credits last {PACK_MONTHS} months.</> : free ? open ? "No card needed." : "Sign-ups are paused for the moment." : null}</p>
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
          <h2>Jobs and company data, as files you can download</h2>
          <p>Datasets are for studying a whole market at once. They&apos;re still a plan, so they don&apos;t have a price yet. If you tell us what you&apos;d use them for, it helps us build the right thing.</p>
          <Link href="/early-access?use=datasets" className="b k">Ask about datasets</Link>
        </div>
      </div>
    </div>
  );
}
