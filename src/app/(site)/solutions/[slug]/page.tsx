import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PickPanel } from "@/components/data/PickPanel";
import { SolutionIcon } from "@/components/data/SolutionIcon";
import { StackLookup } from "@/components/data/StackLookup";
import { InYourProduct } from "@/components/home/Example";
import { Report } from "@/components/home/Numbers";
import { Head, Logo, Name, Photo } from "@/components/home/parts";
import { Closing, EARLY, Faq, More } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { companyStack, mentions, signalsFor } from "@/lib/home/data";
import { capital, pickByKey, pickHref, pickSearch, toolLogo, type Pick } from "@/lib/home/signals";
import { postedAgo } from "@/lib/jobs";
import { hiringCompanies, searchJobs } from "@/lib/queries";
import { solutionBySlug, type Solution } from "@/lib/solutions";

export const dynamic = "force-dynamic";
// The questions get a different face than the top of the page.
const FAQ_PHOTO: Record<Solution["group"], { photo: string; alt: string }> = {
  use: { photo: "faq", alt: "A woman laughing during a meeting" },
  business: { photo: "hired", alt: "A smiling man resting his head on his hand" },
  market: { photo: "remote", alt: "A woman smiling at her phone in a room full of plants" },
};
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = solutionBySlug((await params).slug);
  return s ? { title: s.title.filter(Boolean).join(" "), description: s.about, alternates: { canonical: `/solutions/${s.slug}` } } : {};
}

export default async function SolutionPage({ params }: Props) {
  const s = solutionBySlug((await params).slug);
  if (!s) notFound();
  const clues = s.clues.map(([key, why]) => ({ pick: pickByKey(key)!, why }));
  return (
    <div className="hm">
      <section className="so"><div className="w">
        <div>
          <p className="eb"><Link href="/solutions">Solutions</Link> <span aria-hidden>/</span> {s.name}</p>
          <h1>{s.title[0]} <mark>{s.title[1]}</mark></h1>
          <p className="lede">{s.lede}</p>
          <div className="act l"><a href="#live" className="b p">{s.panel === "stack" ? "Look up a company" : s.panel === "api" ? "See an example" : "See live examples"}</a>{s.panel === "api" ? <More href="/docs/api">Read the API docs</More> : <More href={`${EARLY}?use=${s.use}`}>Tell us what you need</More>}</div>
        </div>
        <Photo name={s.photo} alt={s.alt} first />
      </div></section>

      <section className="sx" id="live"><div className="w">
        <Head title={s.panelTitle}>{s.panelText}</Head>
        <Suspense fallback={<div className="bx wait tall" />}><Live s={s} picks={clues.map((c) => c.pick)} /></Suspense>
      </div></section>

      <section className="sx"><div className="w">
        <div className="hd2"><h2>How to go about it</h2></div>
        <ol className="stp">{s.steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
      </div></section>

      <section className="sx"><div className="w">
        <div className="hd2"><h2>{s.cluesTitle}</h2></div>
        <div className="c2">
          {clues.map(({ pick, why }) => (
            <article key={pick.key}>
              <h3>{pick.q && toolLogo(pick.q) ? <Name>{pick.label}</Name> : pick.q ? capital(pick.label) : pick.industry ? `${pick.label} at HR companies` : `${pick.label} jobs`}</h3>
              <p>{why}</p>
              <Suspense fallback={<More href={pickHref(pick)}>See the live jobs</More>}><Count pick={pick} /></Suspense>
            </article>
          ))}
        </div>
      </div></section>

      <Faq items={s.faq} {...FAQ_PHOTO[s.group]} />

      <section className="sx s2"><div className="w">
        <div className="hl"><h2>You may also like</h2></div>
        <div className="c3">{s.related.map((r) => solutionBySlug(r)!).map((r) => <Link key={r.slug} href={`/solutions/${r.slug}`} className="sc3" prefetch={false}><h3><span className="ib"><SolutionIcon slug={r.slug} /></span>{r.name}</h3><p>{r.line}</p></Link>)}</div>
      </div></section>

      <Closing use={s.use} title={s.closing} text={s.use === "api" ? "Everything on this page is free to look at. When you'd like it in your own software, make a key and use your 250 free credits a month." : "Everything on this page is free to look at today. Tell us what else would help, and we'll email you when it's ready to try."} />
    </div>
  );
}

async function Count({ pick }: { pick: Pick }) {
  const { total } = await searchJobs(pickSearch(pick), 1, 24);
  return <More href={pickHref(pick)}>{total ? `${total.toLocaleString("en-US")} live ${total === 1 ? "job" : "jobs"}` : "See the live jobs"}</More>;
}

// The live part, by the kind of page.
async function Live({ s, picks }: { s: Solution; picks: Pick[] }) {
  if (s.panel === "picks") return <PickPanel picks={picks} first={await signalsFor(picks[0])} />;
  if (s.panel === "report") return <Report counts={await mentions()} />;
  if (s.panel === "stack") {
    const companies = await hiringCompanies();
    const known = ["gitlab", "databricks", "stripe", "figma", "reddit", "airbnb"].flatMap((x) => companies.filter((c) => c.slug === x)).slice(0, 5).map((c) => ({ name: c.name, slug: c.slug, logo: c.logo_url }));
    return <StackLookup first={known[0] ? await companyStack(known[0].slug) ?? null : null} known={known} />;
  }
  if (s.panel === "api") return <InYourProduct logo={(await hiringCompanies()).find((c) => c.slug === "datagrail")?.logo_url ?? null} />;
  const { jobs } = await searchJobs({}, 1);
  const newest = jobs.filter((j, i) => jobs.findIndex((x) => x.org?.slug === j.org?.slug) === i).slice(0, 7);
  return (
    <>
      <div className="bx">
        {newest.length ? newest.map((j) => (
          <Link key={j.id} className="jr" href={`/jobs/${j.slug}`} prefetch={false}>
            <Logo name={j.org?.name ?? ""} src={j.org?.logo_url} /><span><b>{j.title}</b><small>{j.org?.name}</small></span>
            {j.published_at ? <small>{postedAgo(j.published_at)}</small> : null}
          </Link>
        )) : <p className="none">The jobs didn&apos;t load. You can still <Link href="/jobs">open the job board</Link>.</p>}
      </div>
      <div className="pf"><Link href="/jobs" className="b k">Visit the job board <ArrowRight size={18} aria-hidden /></Link></div>
    </>
  );
}
