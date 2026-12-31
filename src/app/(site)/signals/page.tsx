import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { SignalCard } from "@/components/data/SignalCard";
import { SignalIcon } from "@/components/data/SignalIcon";
import { SignalFlow } from "@/components/data/SignalFlow";
import { Figure } from "@/components/home/Figure";
import { PostSignals } from "@/components/home/Example";
import { ChangingWord, Marquee, PauseButton, Sheet, UseTabs } from "@/components/home/Hero";
import { Head, Logo, Photo } from "@/components/home/parts";
import { Chips, Closing, EARLY, Faq, More, type Question } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { signalExamples } from "@/lib/home/data";
import { PLANNED, SIGNAL_GROUPS, SIGNAL_PAGES, signalPage } from "@/lib/signalPages";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sales signals in job posts",
  description: `${SIGNAL_PAGES.length} clues in live job posts that a company may need what you sell, each with a real example, why it helps and how to act on it.`,
  alternates: { canonical: "/signals" },
};

const WORDS = ["hires your buyer", "uses a competitor", "has an audit ahead", "starts a big project", "opens a new store"];
const STAGE = ["rules-to-meet", "uses-a-competitor", "first-hire", "big-project", "new-leader"];
const FAQ: Question[] = [
  ["What is a sales signal?", "It's something a company does in public that hints it may need what you sell. For example, a company hiring for a SOC 2 audit may also need security software."],
  ["Which signal should I start with?", "Think of your last few good customers and what was going on when they bought. If several had a new leader or a big project, start there, because the same moment is likely to work again."],
  ["Are the examples real?", "Yes. Each one comes from a job post that was live when we last checked, and we refresh them a few times a day. A post shows what a company wrote, so read it before you decide what it means."],
  ["Can I get an alert when a signal appears?", "You can save a job search and get new matches by email today, with a free account. Alerts sent to your own system are planned, so please tell us if you'd use them."],
  ["Is one signal enough?", "Sometimes. Two together are usually better, such as a growing team that also names a tool you work with. It gives you a shorter list and a stronger reason to write."],
];

const inGroup = (key: string) => SIGNAL_PAGES.filter((s) => s.group === key);

export default function Signals() {
  const [tools, hiring, plans] = SIGNAL_GROUPS;
  return (
    <div className="hm">
      <section className="hx sh">
        <Sheet />
        <div className="hrow">
          <Photo name="blazer" alt="A smiling woman in a dark blazer" className="hpl" first />
          <Figure name="doors" className="hl1" />
          <Photo name="heroR" alt="A smiling man talking with a colleague in an office" className="hpr" first />
          <Figure name="layers" className="hl2" />
        </div>
        <div className="w">
          <h1>Know when a company <ChangingWord words={WORDS} said="hires your buyer, uses a competitor or starts a big project" /></h1>
          <p className="lede">Job posts are full of clues about what a company may need next. Here are {SIGNAL_PAGES.length} worth knowing, each with a real example and a friendly way to act on it.</p>
          <div className="act">
            <Link href={`${EARLY}?use=webhooks`} className="b p">Ask for alerts</Link>
            <More href="#tools">See all {SIGNAL_PAGES.length} signals</More>
          </div>
          <UseTabs label="Signals to try" tabs={STAGE.map((slug) => signalPage(slug)!).map((s) => ({
            name: s.name, icon: <SignalIcon slug={s.slug} />, panel: <>
              <h2>{s.title.join(" ")}</h2>
              <p>{s.lede}</p>
              <Suspense fallback={<div className="bx wait tall" />}><Flow slug={s.slug} /></Suspense>
              <div className="pf"><Link href={`/signals/${s.slug}`} className="b k">See who matches <ArrowRight size={18} aria-hidden /></Link></div>
            </>,
          }))} />
        </div>
      </section>

      <section className="src2"><div className="w"><p>Seen in live job posts</p></div>
        <Suspense fallback={<div className="tck wait" />}><Ticker /></Suspense>
      </section>

      <section className="sx"><div className="w">
        <Head title="One job post can hold several signals">This is a real one from DataGrail. Each color points to a signal you could act on, depending on what you sell.</Head>
        <PostSignals />
      </div></section>

      <section className="sx" id={tools.key}><div className="w"><div className="big1">
        <div className="gtop"><div><h2 className="bn">{inGroup(tools.key).length}<small>signals in the tools it uses</small></h2><p className="ln2">{tools.line}</p></div><Link href="/data/tech-stack" className="b">Look up any tool</Link></div>
        <div className="c3"><Cards group={tools.key} /></div>
      </div></div></section>

      <section className="sx" id={hiring.key}><div className="w">
        <Head title={hiring.name}>{hiring.line}</Head>
        <div className="c3"><Cards group={hiring.key} /></div>
      </div></section>

      <section className="sx" id={plans.key}><div className="w">
        <Head title={plans.name}>{plans.line}</Head>
        <div className="c3">
          <Cards group={plans.key} />
          <article className="yb w2 lku"><div><h3>Look up any topic</h3><p>There are more than fifty topics to choose from, each with the companies that mention it today.</p><Link href="/data/buying-signals" className="b k">Open the topic lookup</Link></div><Figure name="field" /></article>
        </div>
      </div></section>

      <section className="sx"><div className="w">
        <div className="jb"><div className="fgp"><Figure name="bell" /><PauseButton /></div>
          <div><h2>Hear about new matches by email</h2><p>Search for a tool or a topic on the job board and save it. We&apos;ll send you new jobs every day or every week, so you don&apos;t have to remember to look. It works today with a free account.</p>
            <Link href="/jobs" className="b k">Start a search <ArrowRight size={18} aria-hidden /></Link></div></div>
      </div></section>

      <section className="sx" id="planned"><div className="w">
        <Head title="Signals we'd like to add">These need more history than Ocelot has today, or a list of your own. We&apos;d rather wait than guess, so they aren&apos;t open yet.</Head>
        <ul className="pln">{PLANNED.map((p) => <li key={p.name}><h3>{p.name}</h3><p>{p.line}</p></li>)}</ul>
        <div className="pf"><More href={`${EARLY}?use=webhooks`}>Tell us which one you&apos;d use</More></div>
      </div></section>

      <Faq items={FAQ} photo="remote" alt="A woman smiling at her phone in a room full of plants" />
      <Closing use="webhooks" title="Reach out at the right time" text="Every signal here is free to look at today. For alerts and lists, leave your email and we'll write when there's something to try.">
        <Suspense fallback={null}><Hiring /></Suspense>
      </Closing>
    </div>
  );
}

async function Flow({ slug }: { slug: string }) {
  return <SignalFlow s={signalPage(slug)!} example={(await signalExamples()).find((e) => e.slug === slug)} />;
}

async function Hiring() {
  return <Chips rows={(await signalExamples()).filter((e) => e.logo).slice(-4).map((e) => ({ ...e, slug: e.at }))} />;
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

// The cards come without examples first, so the page never waits for them.
function Cards({ group }: { group: string }) {
  return <Suspense fallback={inGroup(group).map((s) => <SignalCard key={s.slug} s={s} />)}><Live group={group} /></Suspense>;
}
async function Live({ group }: { group: string }) {
  const all = await signalExamples();
  return inGroup(group).map((s) => <SignalCard key={s.slug} s={s} example={all.find((e) => e.slug === s.slug)} />);
}
