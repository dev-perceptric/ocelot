import type { Metadata } from "next";
import { ArrowRight, Bell, Building2, ListFilter, Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Flow } from "@/components/data/Flow";
import { Figure } from "@/components/home/Figure";
import { PauseButton } from "@/components/home/Hero";
import { Head, Logo, Marked, Name, Photo } from "@/components/home/parts";
import { Areas, Closing, Faq, More, Ways, type Question } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { DATA_PACKS, FREE_JOBS } from "@/lib/dataPacks";
import { signalsFor } from "@/lib/home/data";
import { BOARDS, pickByKey, toolLogo } from "@/lib/home/signals";
import { postedAgo } from "@/lib/jobs";
import { dollars } from "@/lib/packages";
import { COUNTRIES } from "@/lib/places";
import { countCompanies, searchJobs } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Job data: every open job in one place",
  description: "Search live jobs from companies' own career pages in one list. See who's hiring, for what, and read the job post behind each result.",
  alternates: { canonical: "/data/jobs" },
};

const n = (x: number) => x.toLocaleString("en-US");
const FAQ: Question[] = [
  ["Where do the jobs come from?", "From the career pages companies run themselves, on systems such as Greenhouse, Lever and Workday. We don't copy jobs from other job sites, so each one links back to the company."],
  ["How fresh are they?", "Ocelot checks most job boards at least once a day. When a company takes a job down, it drops off the list, so you spend less time on roles that are already filled."],
  ["What if the same job is posted twice?", "Companies often post one job in several places. Ocelot looks for copies and shows the job once, which keeps the counts closer to the truth."],
  ["Can I leave out recruiting agencies?", "You can turn off jobs posted by agencies that use Ocelot. Some agencies post through other systems, and those can still show up in your results."],
  ["Can I get the jobs as a file or through an API?", "A few testers are using the API now, and its docs are open to everyone, so you can see what it does. Files are still a plan. If you ask for early access, please tell us which one you'd use, because it helps us decide what to work on next."],
  ["What does it cost?", `Searching on the site is free, and so are saved searches. The API will give you ${FREE_JOBS} jobs a month for free, with packs from ${dollars(DATA_PACKS[0].cents)} when you need more. The pricing page has the full list.`],
];

export default async function JobData() {
  const [{ jobs, total }, companies, remote, tool] = await Promise.all([
    searchJobs({}, 1), countCompanies(), searchJobs({ category: "marketing", where: ["remote"], posted: 7 }, 1, 12), signalsFor(pickByKey("hubspot")!),
  ]);
  const once = <T extends { org: { slug: string } | null }>(list: T[]) => list.filter((j, i) => list.findIndex((x) => x.org?.slug === j.org?.slug) === i);
  const filtered = once(remote.jobs).slice(0, 4);
  const newest = once(jobs)[0];
  const proof = tool.rows[0];
  const facts: [string, string][] = [
    [total ? n(total) : "Every job", "live jobs"], [companies ? n(companies) : "Many", "companies hiring"],
    [String(BOARDS.length), "career page systems"], [String(COUNTRIES.length), "countries to search"],
  ];

  return (
    <div className="hm">
      <section className="jh"><div className="w">
        <div>
          <p className="eb">Job data</p>
          <h1>Thousands of career pages in <mark>one place</mark></h1>
          <ul className="ck">
            <li>Search company career pages built on <Name>Greenhouse</Name>, <Name>Lever</Name>, <Name>Workday</Name> and {BOARDS.length - 3} more systems at once</li>
            <li>Narrow the list by role, place, pay, industry or any word in the post</li>
            <li>Save a search, and we&apos;ll email you when new jobs match</li>
          </ul>
          <div className="act l">
            <Link href="/jobs" className="b p">Search jobs</Link>
            <Link href="/docs/api" className="b">Read the API docs</Link>
            <More href="/companies">See who&apos;s hiring most</More>
          </div>
        </div>
        <div className="flw"><Flow /><PauseButton /></div>
      </div></section>

      <section className="sx s1"><div className="w">
        <Head title="Career pages, brought together">Companies post jobs on their own sites, in many different formats. Ocelot reads them and puts them in one list that you can search.</Head>
        <dl className="fx">{facts.map(([v, l]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
      </div></section>

      <section className="sx"><div className="w">
        <Head title="From a search to a good reason to call">An open job tells you what a company needs help with. Here&apos;s one way to go from a long list to a short one.</Head>

        <div className="st">
          <div><p className="eb"><Search size={16} aria-hidden /> Step 1</p><h3>Search many career pages at once</h3>
            <p>Checking companies one by one takes hours, and it&apos;s easy to miss a new post. One search here covers every career page we read.</p>
            <Link href="/jobs" className="b k">Try a search <ArrowRight size={18} aria-hidden /></Link></div>
          <div className="lgs">{BOARDS.map((b) => <span key={b.name}><Name>{b.name}</Name></span>)}</div>
        </div>

        <div className="st r">
          <div><p className="eb"><ListFilter size={16} aria-hidden /> Step 2</p><h3>Narrow it down</h3>
            <p>A short list is easier to act on. Try starting with the role and the place, then add one more filter, such as jobs posted this week.</p>
            <p>Words from the post work too, so you can look for a tool or a project by name.</p>
            <More href="/jobs?category=marketing&where=remote&posted=7">Open this search</More></div>
          <div className="bx">
            <div className="fl"><span>Marketing</span><span>Remote</span><span>Past week</span><b>{remote.total ? `${n(remote.total)} jobs` : null}</b></div>
            {filtered.length ? filtered.map((j) => (
              <Link key={j.id} className="jr" href={`/jobs/${j.slug}`} prefetch={false}>
                <Logo name={j.org?.name ?? ""} src={j.org?.logo_url} /><span><b>{j.title}</b><small>{j.org?.name}</small></span>
                {j.published_at ? <small>{postedAgo(j.published_at)}</small> : null}
              </Link>
            )) : <p className="none">These jobs didn&apos;t load. You can still <Link href="/jobs">search every job</Link>.</p>}
          </div>
        </div>

        <div className="st">
          <div><p className="eb"><Building2 size={16} aria-hidden /> Step 3</p><h3>Read the post behind the match</h3>
            <p>Every result opens the full job post, so you can see the exact words a company used. That gives you something real to mention when you reach out.</p>
            <More href="/data/tech-stack">Look up a company&apos;s tools</More></div>
          {proof?.quote ? (
            <figure className="bx pr">
              <figcaption><Logo name={proof.company} src={proof.logo} /><span><b>{proof.company}</b><small>{proof.job.title}</small></span></figcaption>
              <blockquote className="qt"><Marked quote={proof.quote} /></blockquote>
              <div className="tags">{["HubSpot", ...proof.tools].filter((t) => toolLogo(t)).slice(0, 4).map((t) => <span key={t} className="g"><Name>{t}</Name></span>)}</div>
              <More href={`/jobs/${proof.job.slug}`}>Read the whole post</More>
            </figure>
          ) : <Figure name="reader" />}
        </div>

        <div className="st r">
          <div><p className="eb"><Bell size={16} aria-hidden /> Step 4</p><h3>Hear about new jobs by email</h3>
            <p>Timing matters, because a company that posted yesterday is still working out what it needs. Save your search and choose a daily or weekly email.</p>
            <p>This works today with a free account.</p>
            <Link href="/signup" className="b k">Create a free account <ArrowRight size={18} aria-hidden /></Link></div>
          <div className="vz tallv"><Figure name="bell" />{newest ? <p className="toast"><Logo name={newest.org?.name ?? ""} src={newest.org?.logo_url} /><span><b>{newest.title}</b><small>New at {newest.org?.name}</small></span></p> : null}</div>
        </div>
      </div></section>

      <section className="sx"><div className="w">
        <Head title="What people do with it">The same list can answer very different questions, depending on what you do.</Head>
        <div className="c3">
          <article className="wh"><Photo name="sales" alt="Two colleagues talking at a table in a sunny office" /><h3>Find new customers</h3><p>A company hiring for a problem you solve may be glad to hear from you while it&apos;s still looking.</p><More href="/solutions/find-customers">How to find customers</More></article>
          <article className="wh"><Photo name="walk" alt="Three women laughing as they walk through a city" /><h3>Keep up with customers</h3><p>When a customer starts hiring again, their needs may be growing too. It&apos;s a friendly reason to check in.</p><More href="/solutions/enrich-accounts">Follow your accounts</More></article>
          <article className="wh"><Photo name="meeting" alt="Two women listening during a meeting" /><h3>Plan a campaign</h3><p>Pick companies hiring for one kind of role, then write a message that fits what they&apos;re doing.</p><More href="/solutions/agencies">See an agency example</More></article>
        </div>
      </div></section>

      <section className="sx"><div className="w">
        <div className="bt">
          <article className="b1"><h3>What companies are hiring for today</h3><p className="p">Counted once a day from every live job.</p><Suspense fallback={<div className="vb" />}><Areas /></Suspense></article>
          <article className="b2 tb2"><h3>Tools in those jobs</h3><p className="p">Many posts name the software a team works with.</p><div className="vz"><Figure name="layers" /></div><More href="/data/tech-stack">Look up a tool</More></article>
          <article className="b2 tb2"><h3>Plans in those jobs</h3><p className="p">Others describe a project, like getting ready for SOC 2.</p><div className="vz"><Figure name="field" /></div><More href="/data/buying-signals">Look up a topic</More></article>
        </div>
      </div></section>

      <Ways />
      <Faq items={FAQ} />
      <Closing use="api" title="Tell us how you'd use job data" text="Searching is free today. For files, an API or alerts to your own system, leave your email and we'll write when there's something to try." />
    </div>
  );
}
