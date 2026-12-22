import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyLine } from "@/components/data/CopyLine";
import { SignalCard } from "@/components/data/SignalCard";
import { SignalPanel } from "@/components/data/SignalPanel";
import { SolutionIcon } from "@/components/data/SolutionIcon";
import { StackLookup } from "@/components/data/StackLookup";
import { Figure } from "@/components/home/Figure";
import { PauseButton, Sheet } from "@/components/home/Hero";
import { Head, Name, Photo } from "@/components/home/parts";
import { Chips, Closing, EARLY, More } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { companyStack, signalExamples, signalsFor } from "@/lib/home/data";
import { capital, pickByKey, pickHref, toolLogo, type Pick } from "@/lib/home/signals";
import { hiringCompanies } from "@/lib/queries";
import { facesFor, SIGNAL_GROUPS, signalPage, type SignalGroup, type SignalPage } from "@/lib/signalPages";
import { solutionBySlug } from "@/lib/solutions";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

// Two drawings for the top of the page and one for the yellow card.
const DRAWINGS: Record<SignalGroup, [string, string, string]> = {
  tools: ["layers", "bricks", "faders"], hiring: ["doors", "chairs", "lot"], plans: ["tokens", "lot", "domino"],
};
const KNOWN = ["gitlab", "databricks", "stripe", "figma", "reddit", "airbnb"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = signalPage((await params).slug);
  return s ? { title: `${s.title.join(" ")}: a sales signal`, description: `${s.line} See live examples, why it helps and how to act on it.`, alternates: { canonical: `/signals/${s.slug}` } } : {};
}

export default async function Signal({ params }: Props) {
  const s = signalPage((await params).slug);
  if (!s) notFound();
  const group = SIGNAL_GROUPS.find((g) => g.key === s.group)!;
  const solution = solutionBySlug(s.solution)!;
  const faces = facesFor(s.slug);
  const [left, right, small] = DRAWINGS[s.group];
  return (
    <div className="hm">
      <section className="hx sp">
        <Sheet />
        <div className="hrow">
          <Photo name={s.photo} alt={s.alt} className="hpl" first />
          <Figure name={left} className="hl1" />
          <Photo name={faces.top.photo} alt={faces.top.alt} className="hpr" first />
          <Figure name={right} className="hl2" />
        </div>
        <div className="w">
          <p className="eb"><Link href="/signals">Signals</Link> <span aria-hidden>/</span> <Link href={`/signals#${group.key}`}>{group.name}</Link></p>
          <h1>{s.title[0]} <mark>{s.title[1]}</mark></h1>
          <p className="lede">{s.lede}</p>
          <div className="act"><Link href={`${EARLY}?use=webhooks`} className="b p">Ask for alerts</Link><More href="#act">How to act on it</More></div>
          <div id="live"><Suspense fallback={<div className="pn wait tall" />}><Live s={s} /></Suspense></div>
        </div>
      </section>

      <section className="sx"><div className="w"><div className="bt">
        <article className="b1"><Suspense fallback={<div className="vb" />}><Numbers s={s} /></Suspense></article>
        <article className="b2 txt"><h2 className="h3">Why it works</h2><p>{s.why}</p></article>
        <article className="b2 txt yel"><div><h2 className="h3">Before you write</h2><p>{s.careful}</p></div><Figure name={small} /><PauseButton /></article>
      </div></div></section>

      <section className="sx" id="act"><div className="w">
        <Head title="How to act on it">It helps to start with the first one, because it usually makes the others easier.</Head>
        <ol className="stp th cd">{s.act.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
        <div className="jb say2">
          <div><h2>A first line you could try</h2><p>&ldquo;{s.opener}&rdquo;</p><CopyLine text={s.opener} /></div>
          <Photo name={faces.middle.photo} alt={faces.middle.alt} />
        </div>
      </div></section>

      <section className="sx"><div className="w">
        <Head title="Signals that go well with it">Two signals together usually give you a shorter, better list.</Head>
        <Suspense fallback={<div className="c3">{s.related.map((r) => <SignalCard key={r} s={signalPage(r)!} look="hiring" />)}</div>}><Related s={s} /></Suspense>
        <Link href={`/solutions/${solution.slug}`} className="sc3 wid"><h3><span className="ib"><SolutionIcon slug={solution.slug} /></span>{solution.name}</h3><p>{solution.about}</p></Link>
      </div></section>

      <Closing use="webhooks" title="Hear about it first" text="Looking is free today. If you'd like a message when a company matches, leave your email and we'll write when alerts are ready.">
        <Suspense fallback={null}><Matching s={s} /></Suspense>
      </Closing>
    </div>
  );
}

async function Related({ s }: { s: SignalPage }) {
  const all = await signalExamples();
  return <div className="c3">{s.related.map((r) => <SignalCard key={r} s={signalPage(r)!} example={all.find((e) => e.slug === r)} look="hiring" />)}</div>;
}

async function Matching({ s }: { s: SignalPage }) {
  return <Chips rows={(await signalsFor(pickByKey(s.clues[0])!)).rows} />;
}

const known = async () => {
  const companies = await hiringCompanies();
  return KNOWN.flatMap((x) => companies.filter((c) => c.slug === x)).slice(0, 5).map((c) => ({ name: c.name, slug: c.slug, logo: c.logo_url }));
};

// What someone can try straight away: companies that match, or for the one page about a single company, its tools.
async function Live({ s }: { s: SignalPage }) {
  const picks = s.clues.map((k) => pickByKey(k)!);
  if (!s.panel) return <SignalPanel picks={picks} first={await signalsFor(picks[0])} text={s.panelText} />;
  const list = await known();
  return <div className="pn"><section><h2>Try it with a company</h2><p>{s.panelText}</p><StackLookup first={list[0] ? await companyStack(list[0].slug) ?? null : null} known={list} /></section></div>;
}

const called = (p: Pick) => (p.q && toolLogo(p.q) ? <Name>{p.q}</Name> : capital(p.label));
const inText = (p: Pick) => (p.q ? <>mention {toolLogo(p.q) ? <Name>{p.q}</Name> : p.q}</> : <>for {called(p)}</>);
// The live size of each clue, the first one in large type.
async function Numbers({ s }: { s: SignalPage }) {
  let rows: { key: string; name: React.ReactNode; href: string; n: number }[], title = "Live jobs with this signal", under: React.ReactNode, cap = "Live jobs by clue";
  if (s.panel) {
    const first = (await known())[0], stack = first ? await companyStack(first.slug) : null;
    rows = (stack?.tools ?? []).slice(0, 6).map((t) => ({ key: t.name, name: <Name>{t.name}</Name>, href: `/jobs/${t.job.slug}`, n: t.posts }));
    title = `An example from ${stack?.company ?? "one company"}`;
    under = <>of its newest {stack?.read} posts name {rows[0]?.name}</>;
    cap = "Posts that name each tool";
  } else {
    const picks = s.clues.map((k) => pickByKey(k)!);
    const totals = await Promise.all(picks.map(async (p) => (await signalsFor(p)).total));
    rows = picks.map((p, i) => ({ key: p.key, name: called(p), href: pickHref(p), n: totals[i] })).filter((r) => r.n);
    under = rows.length ? inText(pickByKey(rows[0].key)!) : null;
  }
  if (!rows.length) return <><h2 className="h3">{title}</h2><p className="p">The numbers didn&apos;t load this time. You can still see the companies above.</p></>;
  const top = Math.max(...rows.map((r) => r.n));
  return (
    <>
      <h2 className="h4">{title}</h2>
      <p className="v">{rows[0].n.toLocaleString("en-US")}</p>
      <p className="p">{under}</p>
      <p className="cap2">{cap}</p>
      <ul className="ab">{rows.map((r) => <li key={r.key}><Link href={r.href} prefetch={false}><span>{r.name}</span><i><b style={{ width: `${Math.max(1, (r.n / top) * 100)}%` }} /></i><em>{r.n.toLocaleString("en-US")}</em></Link></li>)}</ul>
    </>
  );
}
