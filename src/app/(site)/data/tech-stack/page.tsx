import type { Metadata } from "next";
import { Building2, Cpu, Handshake, RefreshCw, Repeat2, Search, Table2 } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { StackLookup } from "@/components/data/StackLookup";
import { TermLookup } from "@/components/data/TermLookup";
import { Figure } from "@/components/home/Figure";
import { Marquee, PauseButton } from "@/components/home/Hero";
import { Tiles } from "@/components/home/Numbers";
import { Head, Logo, Marked, Name, Photo } from "@/components/home/parts";
import { Closing, Faq, More, Ways, type Question } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { companyStack, mentions, signalsFor } from "@/lib/home/data";
import { isSystem, pickByKey, TOOL_GROUPS, TOOLS } from "@/lib/home/signals";
import { countCompanies, hiringCompanies } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Tech stack lookup: the tools companies use",
  description: "Look up a tool to see which companies mention it, or a company to see its tools. Every match comes from a live job post you can read.",
  alternates: { canonical: "/data/tech-stack" },
};

const POPULAR = ["Salesforce", "HubSpot", "Snowflake", "Shopify", "Figma", "Kubernetes", "Claude", "Power BI", "PostgreSQL", "Zendesk"];
const TRY = ["databricks", "datadog", "stripe", "figma", "gitlab", "reddit", "coinbase", "anduril-industries", "spacex", "airbnb"];
const USES = [
  { icon: Cpu, name: "Find companies that fit your product", line: "If your product works with Shopify, start with companies that already mention it. They're more likely to have a use for you.", link: "Companies naming Shopify", href: "/data/tech-stack?pick=shopify#look" },
  { icon: Repeat2, name: "Meet people who use another product", line: "Look up a tool you compete with, then read how each team uses it. You'll learn what they care about before you write.", link: "Companies naming Zendesk", href: "/data/tech-stack?pick=zendesk#look" },
  { icon: Handshake, name: "Help teams with a tool you know", line: "Agencies and consultants can look for companies hiring around a tool, and offer help while the seat is empty.", link: "How agencies use it", href: "/solutions/agencies" },
  { icon: Search, name: "Prepare for a call", line: "Look up the company before you talk. Knowing its tools helps you skip the basic questions.", link: "Look up a company", href: "#company" },
  { icon: Table2, name: "Fill in your account list", line: "Add tools to the companies you already track, so you can sort them and choose who to contact first.", link: "Fill in your accounts", href: "/solutions/enrich-accounts" },
  { icon: RefreshCw, name: "Notice when tools change", line: "A new tool in a job post can mean a switch is under way. Alerts for this are planned, and they aren't open yet.", link: "Ask for alerts", href: "/early-access?use=webhooks" },
];
const FAQ: Question[] = [
  ["What is a tech stack?", "It's the set of software a company works with, such as Salesforce for sales or Snowflake for data. Job posts often name these tools, because the new person will usually work with them."],
  ["How does Ocelot know which tools a company uses?", "It reads the company's live job posts and looks for tool names. You can see the sentence each one came from, so you don't have to take our word for it."],
  ["Does a mention mean the company uses that tool?", "Usually, but it isn't certain. Some posts say \"HubSpot or similar,\" which describes a skill. When several posts name the same tool, it's a stronger sign."],
  ["Which tools can I look up?", `There are ${TOOLS.length} well-known tools with their own counts today. You can type any other name too, and it opens as a search across every job post. We leave out names that are also everyday words, like Notion or Excel, because the counts would be wrong.`],
  ["Why can't I find a company?", "It may not have any open jobs on Ocelot right now, or its career page may run on a system we don't read yet. The lookup covers the 5,000 companies with the most open jobs."],
  ["What if a company uses a tool but never mentions it?", "Then we won't see it. Job posts only show part of the picture, so an empty result doesn't prove a company goes without."],
  ["Can I get this for a whole list of companies?", "Yes, through our API, which a few testers are using now. It finds companies by the tools their job posts name, and each tool comes with the post it was in. Files are still a plan, so please tell us which one you'd use when you ask for early access."],
];

export default async function TechStack({ searchParams }: { searchParams: Promise<{ pick?: string | string[] }> }) {
  const { pick: asked } = await searchParams;
  const chosen = pickByKey(typeof asked === "string" ? asked : null);
  const start = chosen?.q && TOOLS.some((t) => t.name === chosen.q) ? chosen : pickByKey("salesforce")!;
  const [first, companies, companyCount, ...feeds] = await Promise.all([
    signalsFor(start), hiringCompanies(), countCompanies(), ...["snowflake", "claude", "figma", "shopify"].map((k) => signalsFor(pickByKey(k)!)),
  ]);
  const known = TRY.flatMap((s) => companies.filter((c) => c.slug === s)).slice(0, 7).map((c) => ({ name: c.name, slug: c.slug, logo: c.logo_url }));
  const stack = known[0] ? await companyStack(known[0].slug) ?? null : null;
  const feed = [0, 1].flatMap((i) => feeds.flatMap((f, k) => (f.rows[i] ? [{ ...f.rows[i], tool: ["Snowflake", "Claude", "Figma", "Shopify"][k] }] : [])));
  const proof = feeds[0].rows.find((r) => r.quote);
  const logos = companies.filter((c) => c.logo_url && !isSystem(c.name)).slice(0, 12);

  return (
    <div className="hm">
      <section className="dh" id="look"><div className="w">
        <p className="eb">Tech stacks</p>
        <h1>Find companies by the <mark>tools they use</mark></h1>
        <p className="lede">Job posts name the software a team works with every day. Look up a tool to see who mentions it, and you&apos;ll have a good idea of a company&apos;s setup before you say hello.</p>
        <TermLookup names={TOOLS.map((t) => t.name)} suggested={POPULAR} start={start} first={first}
          label="Tool name" hint="Type a tool, like Salesforce" sentence="Companies mentioning" />
      </div></section>

      <section className="sx" id="company"><div className="w">
        <Head title="Or start with a company">Type a name to see the tools in its open job posts, with a sentence from one of them.</Head>
        <StackLookup first={stack} known={known} />
      </div></section>

      <section className="sx"><div className="w">
        <Head title="You can check every match">Tool data is only useful when you trust it, so each match leads back to where it came from.</Head>
        <div className="c3 q3">
          <article>
            <h3>{TOOLS.length} tools with live counts</h3><p>From sales software to cloud services, sorted into {TOOL_GROUPS.length} groups.</p><More href="#catalog">See every tool</More>
            <div className="vz mqs"><Marquee>{[0, 1].flatMap((k) => TOOLS.filter((_, i) => i % 2 === 0).map((t) => <span key={k + t.name} className="g"><Name>{t.name}</Name></span>))}</Marquee>
              <Marquee>{[0, 1].flatMap((k) => TOOLS.filter((_, i) => i % 2 === 1).map((t) => <span key={k + t.name} className="g"><Name>{t.name}</Name></span>))}</Marquee></div>
          </article>
          <article>
            <h3>Read from live posts</h3><p>These companies mention the tools below in jobs that are open today.</p><More href="/jobs">Search the posts</More>
            <ul className="vz feed">{feed.slice(0, 5).map((r) => <li key={r.slug + r.tool}><Logo name={r.company} src={r.logo} /><span><b>{r.company}</b> mentions <Name>{r.tool}</Name></span></li>)}</ul>
          </article>
          <article>
            <h3>{companyCount ? `${companyCount.toLocaleString("en-US")} companies hiring` : "Companies hiring now"}</h3><p>Large employers and small teams, each with its own page of open jobs.</p><More href="/companies">See the companies</More>
            <div className="vz mqs"><Marquee>{[0, 1].flatMap((k) => logos.slice(0, 6).map((c) => <span key={k + c.slug} className="g"><Logo name={c.name} src={c.logo_url} />{c.name}</span>))}</Marquee>
              <Marquee>{[0, 1].flatMap((k) => logos.slice(6).map((c) => <span key={k + c.slug} className="g"><Logo name={c.name} src={c.logo_url} />{c.name}</span>))}</Marquee></div>
          </article>
          <article>
            <h3>The sentence behind it</h3><p>You can read the exact words, then open the whole post if you&apos;d like more detail.</p>
            <div className="vz quo">{proof?.quote ? <><p><b>{proof.company}</b> <span className="g"><Name>Snowflake</Name></span></p><p className="qt"><Marked quote={proof.quote} /></p></> : <Figure name="reader" />}</div>
          </article>
          <article>
            <h3>How sure you can be</h3><p>One mention is a clue. When many posts at one company name a tool, it&apos;s far more likely to be part of daily work.</p>
            <div className="vz sure"><p><b>Strong sign</b><i style={{ width: "92%" }} /><span>5 or more posts</span></p><p><b>Good sign</b><i style={{ width: "46%" }} /><span>2 to 4 posts</span></p><p><b>One mention</b><i style={{ width: "14%" }} /><span>1 post</span></p></div>
          </article>
          <article className="yb"><h3>Watch it work</h3><p>Every plate is a tool. The more you know about the stack, the easier it is to see where you fit.</p><Figure name="layers" /><PauseButton /></article>
        </div>
      </div></section>

      <section className="sx" id="catalog"><div className="w">
        <Head title="Every tool you can look up">Pick one to read the job posts that mention it.</Head>
        <Suspense fallback={<div className="big1 wait" />}><Catalog count={companyCount} /></Suspense>
      </div></section>

      <section className="sx"><div className="w">
        <Head title="What you can do with it">A few ways that teams put tool data to work.</Head>
        <div className="c3">{USES.map(({ icon: Icon, name, line, link, href }) => <article key={name}><h3><span className="ib"><Icon size={18} aria-hidden /></span>{name}</h3><p>{line}</p><More href={href}>{link}</More></article>)}</div>
      </div></section>

      <section className="sx"><div className="w"><div className="jb flip">
        <Photo name="code" alt="Someone writing code on a laptop next to two more screens" />
        <div><h2>Write to people about their own work</h2><p>&ldquo;I saw your team is hiring for Snowflake&rdquo; starts a better conversation than a message that could go to anyone. It shows you took the time to look.</p>
          <Link href="/solutions/find-customers" className="b k"><Building2 size={18} aria-hidden /> See how to find customers</Link></div>
      </div></div></section>

      <Ways />
      <Faq items={FAQ} photo="couch" alt="Three colleagues laughing on a couch with their laptops" />
      <Closing use="app" title="See the tools behind a company" text="The lookup on this page is free to use. For lists, filters and alerts, leave your email and we'll write when they're ready to try." />
    </div>
  );
}

async function Catalog({ count }: { count: number }) {
  return <Tiles counts={await mentions()} companies={(await hiringCompanies()).filter((c) => c.logo_url && !isSystem(c.name)).slice(0, 24)} companyCount={count} />;
}
