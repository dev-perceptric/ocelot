import type { Metadata } from "next";
import { SignalIcon as Icon } from "@/components/data/SignalIcon";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PickPanel } from "@/components/data/PickPanel";
import { SignalCard } from "@/components/data/SignalCard";
import { SignalStage } from "@/components/data/SignalStage";
import { SolutionIcon } from "@/components/data/SolutionIcon";
import { StackLookup } from "@/components/data/StackLookup";
import { Head, Photo } from "@/components/home/parts";
import { Closing, EARLY, More } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { companyStack, signalExamples, signalsFor } from "@/lib/home/data";
import { pickByKey } from "@/lib/home/signals";
import { hiringCompanies } from "@/lib/queries";
import { SIGNAL_GROUPS, signalPage, type SignalPage } from "@/lib/signalPages";
import { solutionBySlug } from "@/lib/solutions";
import { sceneOf } from "../scene";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = signalPage((await params).slug);
  return s ? { title: `${s.title.join(" ")}: a sales signal`, description: `${s.line} See live examples, why it helps and how to act on it.`, alternates: { canonical: `/signals/${s.slug}` } } : {};
}

export default async function Signal({ params }: Props) {
  const s = signalPage((await params).slug);
  if (!s) notFound();
  const group = SIGNAL_GROUPS.find((g) => g.key === s.group)!;
  const solution = solutionBySlug(s.solution)!;
  return (
    <div className="hm">
      <section className="so"><div className="w">
        <div>
          <p className="eb"><Link href="/signals">Signals</Link> <span aria-hidden>/</span> <Link href={`/signals#${group.key}`}>{group.name}</Link></p>
          <h1>{s.title[0]} <mark>{s.title[1]}</mark></h1>
          <p className="lede">{s.lede}</p>
          <div className="act l"><a href="#live" className="b p">{s.panel ? "Look up a company" : "See who matches"}</a><More href={`${EARLY}?use=webhooks`}>Ask for alerts</More></div>
        </div>
        <Suspense fallback={<div className="stg wait" />}><Stage s={s} /></Suspense>
      </div></section>

      <section className="sx" id="live"><div className="w">
        <Head title={s.panel ? "Try it with a company" : "Companies that match today"}>{s.panelText}</Head>
        <Suspense fallback={<div className="bx wait tall" />}><Live s={s} /></Suspense>
      </div></section>

      <section className="sx"><div className="w"><div className="st">
        <div><p className="eb"><Icon slug={s.slug} size={16} /> {s.name}</p><h2 className="h3">Why it works</h2><p>{s.why}</p></div>
        <Photo name={s.photo} alt={s.alt} />
      </div></div></section>

      <section className="sx s2"><div className="w">
        <div className="hd2"><h2>How to act on it</h2></div>
        <ol className="stp th">{s.act.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
        <div className="c2 opn">
          <article className="yb"><h3>A first line you could try</h3><p>&ldquo;{s.opener}&rdquo;</p></article>
          <article><h3>Before you write</h3><p>{s.careful}</p></article>
        </div>
      </div></section>

      <section className="sx s2"><div className="w">
        <div className="hl"><h2>Signals that go well with it</h2><p>Two signals together usually give you a shorter, better list.</p></div>
        <Suspense fallback={<div className="c3">{s.related.map((r) => <SignalCard key={r} s={signalPage(r)!} />)}</div>}><Related s={s} /></Suspense>
        <Link href={`/solutions/${solution.slug}`} className="sc3 wid"><h3><span className="ib"><SolutionIcon slug={solution.slug} /></span>{solution.name}</h3><p>{solution.about}</p></Link>
      </div></section>

      <Closing use="webhooks" title="Hear about it first" text="Looking is free today. If you'd like a message when a company matches, leave your email and we'll write when alerts are ready." />
    </div>
  );
}

async function Stage({ s }: { s: SignalPage }) {
  const e = (await signalExamples()).find((x) => x.slug === s.slug);
  return e ? <SignalStage scenes={[sceneOf(s, e)]} /> : <Photo name={s.photo} alt={s.alt} first />;
}

async function Related({ s }: { s: SignalPage }) {
  const all = await signalExamples();
  return <div className="c3">{s.related.map((r) => <SignalCard key={r} s={signalPage(r)!} example={all.find((e) => e.slug === r)} />)}</div>;
}

async function Live({ s }: { s: SignalPage }) {
  if (!s.panel) {
    const picks = s.clues.map((k) => pickByKey(k)!);
    return <PickPanel picks={picks} first={await signalsFor(picks[0])} />;
  }
  const companies = await hiringCompanies();
  const known = ["gitlab", "databricks", "stripe", "figma", "reddit", "airbnb"].flatMap((x) => companies.filter((c) => c.slug === x)).slice(0, 5).map((c) => ({ name: c.name, slug: c.slug, logo: c.logo_url }));
  return <StackLookup first={known[0] ? await companyStack(known[0].slug) ?? null : null} known={known} />;
}
