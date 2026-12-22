import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SignalCard } from "@/components/data/SignalCard";
import { SignalIcon } from "@/components/data/SignalIcon";
import { SignalStage } from "@/components/data/SignalStage";
import { Figure } from "@/components/home/Figure";
import { Marquee, PauseButton } from "@/components/home/Hero";
import { Head, Logo } from "@/components/home/parts";
import { Closing, EARLY, Faq, More, type Question } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { signalExamples } from "@/lib/home/data";
import { PLANNED, SIGNAL_GROUPS, SIGNAL_PAGES, signalPage } from "@/lib/signalPages";
import { sceneOf } from "./scene";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sales signals in job posts",
  description: `${SIGNAL_PAGES.length} clues in live job posts that a company may need what you sell, each with a real example, why it helps and how to act on it.`,
  alternates: { canonical: "/signals" },
};

const STAGE = ["rules-to-meet", "uses-a-competitor", "first-hire", "big-project", "new-leader"];
const FAQ: Question[] = [
  ["What is a sales signal?", "It's something a company does in public that hints it may need what you sell. For example, a company hiring for a SOC 2 audit may also need security software."],
  ["Which signal should I start with?", "Think of your last few good customers and what was going on when they bought. If several had a new leader or a big project, start there, because the same moment is likely to work again."],
  ["Are the examples real?", "Yes. Each one comes from a job post that was live when we last checked, and we refresh them a few times a day. A post shows what a company wrote, so read it before you decide what it means."],
  ["Can I get an alert when a signal appears?", "You can save a job search and get new matches by email today, with a free account. Alerts sent to your own system are planned, and you can ask for early access."],
  ["Is one signal enough?", "Sometimes. Two together are usually better, such as a growing team that also names a tool you work with. It gives you a shorter list and a stronger reason to write."],
];

export default function Signals() {
  return (
    <div className="hm">
      <section className="so"><div className="w">
        <div>
          <p className="eb">Signals</p>
          <h1>Know when a company may <mark>need you</mark></h1>
          <p className="lede">Job posts are full of clues about what a company uses, who it&apos;s adding and what it&apos;s working on. Here are {SIGNAL_PAGES.length} worth knowing, each with a real example and a friendly way to act on it.</p>
          <div className="act l gps">{SIGNAL_GROUPS.map((g) => <a key={g.key} href={`#${g.key}`} className="b">{g.name} <span>{SIGNAL_PAGES.filter((s) => s.group === g.key).length}</span></a>)}</div>
        </div>
        <Suspense fallback={<div className="stg wait" />}><Stage /></Suspense>
      </div></section>

      <Suspense fallback={<div className="tck wait" />}><Ticker /></Suspense>

      {SIGNAL_GROUPS.map((g) => (
        <section key={g.key} className="sx s2" id={g.key}><div className="w">
          <div className="hl"><h2>{g.name}</h2><p>{g.line}</p></div>
          <div className="c3"><Suspense fallback={SIGNAL_PAGES.filter((s) => s.group === g.key).map((s) => <SignalCard key={s.slug} s={s} />)}><Cards group={g.key} /></Suspense>
            {g.key === "plans" ? <article className="yb w2 lku"><h3>Look up any topic</h3><p>There are more than fifty topics to choose from, each with the companies that mention it today.</p><Link href="/data/buying-signals" className="b k">Open the topic lookup</Link><Figure name="field" /></article> : null}
          </div>
        </div></section>
      ))}

      <section className="sx"><div className="w">
        <div className="jb"><div className="fgp"><Figure name="bell" /><PauseButton /></div>
          <div><h2>Hear about new matches by email</h2><p>Search for a tool or a topic on the job board and save it. We&apos;ll send you new jobs every day or every week, so you don&apos;t have to remember to look. It works today with a free account.</p>
            <Link href="/jobs" className="b k">Start a search</Link></div></div>
      </div></section>

      <section className="sx" id="planned"><div className="w">
        <Head title="Signals we'd like to add">These need more history than Ocelot has today, or a list of your own. We&apos;d rather wait than guess, so they aren&apos;t open yet.</Head>
        <ul className="pln">{PLANNED.map((p) => <li key={p.name}><h3>{p.name}</h3><p>{p.line}</p></li>)}</ul>
        <div className="pf"><More href={`${EARLY}?use=webhooks`}>Tell us which one you&apos;d use</More></div>
      </div></section>

      <Faq items={FAQ} photo="remote" alt="A woman smiling at her phone in a room full of plants" />
      <Closing use="webhooks" title="Reach out at the right time" text="Every signal here is free to look at today. For alerts and lists, leave your email and we'll write when there's something to try." />
    </div>
  );
}

async function Stage() {
  const all = await signalExamples();
  return <SignalStage scenes={STAGE.flatMap((slug) => { const e = all.find((x) => x.slug === slug); return e ? [sceneOf(signalPage(slug)!, e)] : []; })} />;
}

async function Ticker() {
  const all = await signalExamples();
  if (all.length < 6) return null;
  return (
    <div className="tck">
      <Marquee>{[0, 1].flatMap((k) => all.map((e) => <span key={k + e.slug} aria-hidden={k === 1 || undefined}><Logo name={e.company} src={e.logo} /><b>{e.company}</b>&nbsp;{e.note}<em><SignalIcon slug={e.slug} size={15} />{signalPage(e.slug)!.name}</em></span>))}</Marquee>
      <PauseButton />
    </div>
  );
}

async function Cards({ group }: { group: string }) {
  const all = await signalExamples();
  return SIGNAL_PAGES.filter((s) => s.group === group).map((s) => <SignalCard key={s.slug} s={s} example={all.find((e) => e.slug === s.slug)} />);
}
