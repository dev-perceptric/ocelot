import type { Metadata } from "next";
import { ArrowRight, Briefcase, ChartColumn, Database, Grid2x2, Lightbulb, Megaphone, RefreshCw, Target, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { InYourProduct, ReadPost } from "@/components/home/Example";
import { Figure } from "@/components/home/Figure";
import { FindPanel } from "@/components/home/FindPanel";
import { ChangingWord, Marquee, Sheet, UseTabs } from "@/components/home/Hero";
import { Report, Tiles } from "@/components/home/Numbers";
import { Head, Logo, Name, Photo } from "@/components/home/parts";
import "@/components/home/home.css";
import { jobsByArea, mentions, signalsFor } from "@/lib/home/data";
import { BOARDS, isSystem, jobsHref, KINDS, pickByKey } from "@/lib/home/signals";
import { postedAgo } from "@/lib/jobs";
import { COUNTRIES } from "@/lib/places";
import { countCompanies, hiringCompanies, searchJobs, type HiringCompany } from "@/lib/queries";
import { readFilters } from "@/lib/search";
import { searchHref } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Ocelot: hiring and tech data from live job posts" },
  description: "See which tools companies use, who they're hiring and what they're working on, read from live job posts. Or find your own next job on the free job board.",
  alternates: { canonical: "/" },
};

// The home page: hiring and tech data for people who sell, recruit or invest (docs/m13-data-homepage.md). The job board
// has its own page at /jobs. Every number and example here is live, from the same job search; the paid data product
// isn't open yet, so those buttons ask for early access and nothing here can be bought.

const n = (x: number) => x.toLocaleString("en-US");
const byArea = (category: string) => searchHref({ ...readFilters({}), category });
const More = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="ar">{children} <ArrowRight size={17} aria-hidden /></Link>;
const EARLY = "/early-access";

const WHO: { photo: string; alt: string; icon: typeof Users; name: string; line: string; link: string; href: string }[] = [
  { photo: "software", alt: "A woman smiling at her desk in front of two screens", icon: Database, name: "Sales software", line: "Add hiring and tool data to your product's search and alerts.", link: "Ask about the API", href: `${EARLY}?use=api` },
  { photo: "agency", alt: "A woman leading a meeting while her team claps", icon: Megaphone, name: "Marketing and sales agencies", line: "Find companies hiring for the work you do, and offer help while they look.", link: "Companies hiring marketers", href: byArea("marketing") },
  { photo: "boards", alt: "A man working at a computer surrounded by plants", icon: Briefcase, name: "Job boards", line: "Fill your board with fresh jobs, and meet employers who may want to advertise.", link: "See the Ocelot job board", href: "/jobs" },
  { photo: "recruit", alt: "A recruiter with a clipboard listening to a candidate", icon: Users, name: "Recruiters", line: "See who's hiring for the roles you place, then match them with your candidates.", link: "Companies hiring engineers", href: byArea("engineering") },
  { photo: "invest", alt: "A smiling man in a dark suit", icon: TrendingUp, name: "Investors", line: "Follow the companies you care about. Hiring often moves before the news does.", link: "See who's hiring most", href: "/companies" },
  { photo: "consult", alt: "A woman explaining a plan on a whiteboard", icon: Lightbulb, name: "Consultants", line: "Find companies starting a project you know well, such as a SOC 2 audit.", link: "Jobs that mention SOC 2", href: jobsHref("SOC 2") },
];

const WAYS: { figure: string; name: string; line: string; use: string; note: string }[] = [
  { figure: "faders", name: "App", line: "Search and filter companies by tool, topic or team, then copy your list into a spreadsheet.", use: "app", note: "Filter by tool, topic, team or first hire" },
  { figure: "bricks", name: "API", line: "Run the same search from your own code, with the same filters as the app.", use: "api", note: "Jobs, companies, tools and topics" },
  { figure: "drums", name: "Datasets", line: "Download everything as files, for when you'd like to study the whole market.", use: "datasets", note: "Updated as companies open and close jobs" },
  { figure: "domino", name: "Your CRM", line: "Send each new match to your CRM, which is the place you keep track of customers.", use: "crm", note: "So your team sees it where they already work" },
  { figure: "bell", name: "Alerts to your system", line: "Get a message sent to your own system when a company changes, so you don't have to check.", use: "webhooks", note: "New job, new tool or closed job" },
  { figure: "bubbles", name: "AI assistants", line: "Ask your AI assistant who's hiring or who uses a tool, and let it search Ocelot for you.", use: "assistant", note: "Ask in plain words" },
];

const FAQ: [string, string][] = [
  ["What is Ocelot?", "Ocelot reads public job posts to learn about companies: the tools they use, who they're hiring and what they're working on. It also has a free job board for people looking for work."],
  ["Is the hiring data ready to use?", "Partly. You can look up any tool or topic on this page today and see the live jobs that mention it. The full company search, the API and the datasets are still being built, and you can ask for early access."],
  ["Where does the data come from?", "From companies' own job boards, such as the ones they run on Greenhouse or Lever. Each example links back to the job post, so you can check it yourself."],
  ["What is a signal?", "It's a clue in a job post that tells you something useful. For example, a company hiring its first marketer may soon need marketing tools or an agency."],
  ["Does a mention mean the company uses that tool?", "Often, but some posts say \"HubSpot or similar,\" which describes a skill. That's why you can see the sentence behind each match."],
  ["How do I find companies that mention a certain tool?", "Pick the tool in the list on this page, and you'll see every live job that names it. You can then narrow the list by place, team or how recent it is."],
  ["How fresh is it?", "Ocelot checks most job boards at least once a day, and a job drops off once its company takes it down. The counts for tools and topics are refreshed once a day."],
  ["Do you share people's email addresses?", "No. Ocelot is about companies and their public job posts, so you'll see which companies to talk to and why."],
  ["Can anyone see who applied for a job?", "No. Applications, résumés and job trackers are private, and they're never part of the company data."],
  ["What will it cost?", "We haven't set prices for the data yet, and early access is free to ask for. Searching for a job is always free too."],
];

export default async function Home({ searchParams }: { searchParams: Promise<{ signal?: string | string[] }> }) {
  const { signal } = await searchParams;
  const pick = pickByKey(typeof signal === "string" ? signal : null) ?? KINDS[0].picks[0];
  const [{ jobs, total }, companyCount, companies, first] = await Promise.all([searchJobs({}, 1), countCompanies(), hiringCompanies(), signalsFor(pick)]);
  const logoOf = (slug: string) => companies.find((c) => c.slug === slug)?.logo_url ?? null;
  const newest = jobs.filter((j, i) => jobs.findIndex((x) => x.org?.slug === j.org?.slug) === i).slice(0, 6);
  const known = companies.filter((c) => c.logo_url && !isSystem(c.name)).slice(0, 24);
  const example = logoOf("datagrail");
  const facts = total && companyCount;

  return (
    <div className="hm">
      <section className="hx">
        <Sheet />
        <div className="hrow">
          <Photo name="heroL" alt="A woman smiling as she works on her laptop" className="hpl" first />
          <Figure name="reader" className="hl1" />
          <Photo name="heroR" alt="A smiling man talking with a colleague in an office" className="hpr" first />
          <Figure name="chairs" className="hl2" />
        </div>
        <div className="w">
          <h1>Hiring and tech data for <ChangingWord /></h1>
          <p className="lede">
            A job post tells you which tools a company uses, what it&apos;s building and where it&apos;s growing.{" "}
            {total ? <>Ocelot has {n(total)} of them live right now, so you can reach the right company at the right time.</> : <>Ocelot reads them for you, so you can reach the right company at the right time.</>}
          </p>
          <div className="act">
            <Link href={EARLY} className="b p">Get early access</Link>
            <More href="#numbers">Look up a tool</More>
          </div>
          <p className="ask">Looking for a job yourself? <Link href="/jobs">Go to the job board</Link></p>
          <UseTabs tabs={[
            { name: "Sales", icon: <Target size={18} aria-hidden />, panel: <>
              <h2>Find companies to sell to</h2>
              <p>Job posts give you an early look at what a company needs. Pick a signal and see who matches, with the job post behind every one.</p>
              <FindPanel key={pick.key} start={pick.key} first={first} />
            </> },
            { name: "Your accounts", icon: <RefreshCw size={18} aria-hidden />, panel: <>
              <h2>Keep the companies you know up to date</h2>
              <p>Bring your own list, and Ocelot will fill in who each company is hiring and which tools they mention. These companies are hiring today.</p>
              <Suspense fallback={<div className="bx wait tall" />}><Accounts /></Suspense>
              <div className="pf"><Link href={`${EARLY}?use=crm`} className="b k">Ask for this <ArrowRight size={18} aria-hidden /></Link></div>
            </> },
            { name: "In your product", icon: <Grid2x2 size={18} aria-hidden />, panel: <>
              <h2>Add hiring data to your own product</h2>
              <p>We&apos;re planning an API, which is a way for your software to ask Ocelot for data. You could then show live job and tool data inside your app, under your own brand.</p>
              <InYourProduct logo={example} />
              <div className="pf"><Link href={`${EARLY}?use=api`} className="b k">Ask about the API <ArrowRight size={18} aria-hidden /></Link></div>
            </> },
            { name: "Market research", icon: <ChartColumn size={18} aria-hidden />, panel: <>
              <h2>See where a market is heading</h2>
              <p>Hiring often changes before anything is announced. These numbers come from every live job post on Ocelot, counted once a day.</p>
              <Suspense fallback={<div className="bx wait tall" />}><Reports /></Suspense>
              <div className="pf"><Link href="#numbers" className="b k">Explore every tool <ArrowRight size={18} aria-hidden /></Link></div>
            </> },
            { name: "Job boards", icon: <Briefcase size={18} aria-hidden />, panel: <>
              <h2>Fill your board with fresh jobs</h2>
              <p>Do you run a job board or a newsletter? You could fill it with new jobs from company career pages, like the ones on Ocelot&apos;s own board.</p>
              <div className="bx">
                <div className="sq sm"><b>On the Ocelot job board now</b></div>
                {newest.map((j) => (
                  <Link key={j.id} className="jr" href={`/jobs/${j.slug}`} prefetch={false}>
                    <Logo name={j.org?.name ?? ""} src={j.org?.logo_url} />
                    <span><b>{j.title}</b><small>{j.org?.name}</small></span>
                    {j.published_at ? <small className="via">{postedAgo(j.published_at)}</small> : null}
                  </Link>
                ))}
              </div>
              <div className="pf"><Link href="/jobs" className="b k">Visit the job board <ArrowRight size={18} aria-hidden /></Link></div>
            </> },
          ]} />
        </div>
      </section>

      <section className="src2">
        <div className="w">
          <p>Reading public job boards built on</p>
          <Marquee>{[0, 1].flatMap((k) => BOARDS.map((b) => <span key={`${k}${b.name}`} aria-hidden={k === 1 || undefined}><Name>{b.name}</Name></span>))}</Marquee>
        </div>
      </section>

      <section className="sx"><div className="w">
        <Head title="It all starts with a job post">This is a real one from DataGrail. The colors show how much you can learn from a single page.</Head>
        <ReadPost logo={example} />
      </div></section>

      <section className="sx" id="numbers"><div className="w">
        <Suspense fallback={<div className="big1 wait" />}><Numbers companies={known} companyCount={companyCount} /></Suspense>
        <div className="bt">
          <article className="b1">
            <h3>Jobs you can search today</h3>
            <p className="v">{total ? n(total) : "Every job"}</p>
            <p className="p">Every kind of job, from big companies and small teams.</p>
            <Suspense fallback={<div className="vb" />}><Areas /></Suspense>
          </article>
          <article className="b2">
            <h3>Job board systems</h3>
            <div className="b2t"><p className="v">{BOARDS.length}</p><p className="p">The systems companies use to run their career pages.</p></div>
            <div className="sr">{BOARDS.slice(0, 8).map((b) => <span key={b.name}><Name>{b.name}</Name></span>)}</div>
          </article>
          <article className="b3">
            <Photo name="team" alt="Four people talking around a table in a bright office" />
            <h3>Companies hiring</h3>
            <p className="v">{companyCount ? n(companyCount) : "Many"}</p>
            <p className="p">With at least one open job</p>
          </article>
          <article className="b4">
            <Figure name="globe" className="yl" />
            <h3>Countries</h3>
            <p className="v">{COUNTRIES.length}</p>
            <p className="p">You can search</p>
          </article>
        </div>
      </div></section>

      <section className="sx" id="who"><div className="w">
        <Head title="Who Ocelot is for">If your work depends on knowing what companies need, there&apos;s a good chance Ocelot can help.</Head>
        <div className="c3">
          {WHO.map(({ photo, alt, icon: Icon, name, line, link, href }) => (
            <article key={name} className="wh"><Photo name={photo} alt={alt} /><h3><span className="ib"><Icon size={18} aria-hidden /></span>{name}</h3><p>{line}</p><More href={href}>{link}</More></article>
          ))}
        </div>
      </div></section>

      <section className="sx" id="ways"><div className="w">
        <Head title="Use it where you already work">These are the ways we&apos;d like to bring you the data. None of them are open yet, so pick the one you&apos;d use. Your answer helps us decide what to build first.</Head>
        <div className="c3">
          {WAYS.map((x) => (
            <article key={x.name}><div className="vz"><Figure name={x.figure} /></div><h3>{x.name}</h3><p>{x.line}</p><p className="vn">{x.note}</p><More href={`${EARLY}?use=${x.use}`}>I&apos;d use this</More></article>
          ))}
        </div>
      </div></section>

      <section className="sx"><div className="w"><div className="jb">
        <div>
          <h2>Looking for a new job yourself?</h2>
          <p>Ocelot has a free job board too. You can search {facts ? <>{n(total)} jobs from {n(companyCount)} companies</> : "jobs from companies around the world"}, then keep track of every application in one place.</p>
          <Link href="/jobs" className="b k">Go to the job board <ArrowRight size={18} aria-hidden /></Link>
        </div>
        <Photo name="lunch" alt="Three colleagues chatting over lunch" />
      </div></div></section>

      <section className="sx"><div className="w">
        <div className="hd2"><h2>Questions you might have</h2></div>
        <div className="fqw">
          <Photo name="faq" alt="A woman laughing during a meeting" />
          <div className="fq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
        </div>
      </div></section>

      <section className="ca"><div className="w">
        <Photo name="ctaL" alt="A woman in glasses laughing" className="cl" />
        <Photo name="ctaR" alt="A smiling man in a denim shirt" className="cr" />
        <Figure name="block" className="dk" />
        <h2>Your next customer may be hiring right now</h2>
        <p>Tell us how you&apos;d like to use the data, and we&apos;ll email you when there&apos;s something to try.</p>
        <Link href={EARLY} className="b p">Get early access</Link>
        <div className="ch">{first.rows.slice(0, 4).map((r) => <Link key={r.slug} href={`/companies/${r.slug}`} prefetch={false}><Logo name={r.company} src={r.logo} /><b>{r.company}</b>{n(r.open)} open {r.open === 1 ? "job" : "jobs"}</Link>)}</div>
      </div></section>
    </div>
  );
}

// The parts below wait for counts, so the rest of the page never does.
async function Numbers({ companies, companyCount }: { companies: HiringCompany[]; companyCount: number }) {
  return <Tiles counts={await mentions()} companies={companies} companyCount={companyCount} />;
}
async function Reports() {
  return <Report counts={await mentions()} />;
}

async function Areas() {
  const areas = await jobsByArea();
  if (!areas.length) return null;
  const top = areas[0].jobs;
  return (
    <>
      <p className="cap2">Open jobs by type of work</p>
      <ul className="ab">
        {areas.slice(0, 12).map((a) => <li key={a.slug}><Link href={byArea(a.slug)} prefetch={false}><span>{a.name}</span><i><b style={{ width: `${(a.jobs / top) * 100}%` }} /></i><em>{n(a.jobs)}</em></Link></li>)}
      </ul>
    </>
  );
}

// Companies from two searches on the page, with what their job posts say.
async function Accounts() {
  const [a, b] = await Promise.all(["snowflake", "salesforce"].map((k) => signalsFor(pickByKey(k)!)));
  const rows = [...a.rows.map((r) => ({ ...r, tools: ["Snowflake", ...r.tools] })), ...b.rows.map((r) => ({ ...r, tools: ["Salesforce", ...r.tools] }))]
    .filter((r, i, all) => r.logo && all.findIndex((x) => x.slug === r.slug) === i).slice(0, 6);
  if (!rows.length) return <p className="none">These companies didn&apos;t load. You can still <Link href="/companies">see who&apos;s hiring</Link>.</p>;
  return (
    <div className="bx tw" tabIndex={0} role="region" aria-label="Companies and what their job posts say">
      <table className="et">
        <thead><tr><th scope="col">Company</th><th scope="col">Mentions</th><th scope="col">One of its open jobs</th><th scope="col">Open jobs</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.slug}>
              <td><Link href={`/companies/${r.slug}`} prefetch={false}><Logo name={r.company} src={r.logo} />{r.company}</Link></td>
              <td>{r.tools.slice(0, 3).map((t) => <span key={t} className="g"><Name>{t}</Name></span>)}</td>
              <td><Link href={`/jobs/${r.job.slug}`} prefetch={false}>{r.job.title}</Link></td>
              <td><b>{n(r.open)}</b></td>
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sc" aria-hidden />
    </div>
  );
}
