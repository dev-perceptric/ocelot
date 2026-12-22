import type { Metadata } from "next";
import { Banknote, Bot, ChartColumn, ChartLine, CreditCard, Factory, Globe, HeartPulse, Leaf, Lightbulb, Megaphone, MessageCircle, Rocket, Scale, ShieldCheck, ShoppingBag, Target, Timer, TrendingUp } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { TermLookup } from "@/components/data/TermLookup";
import { Figure } from "@/components/home/Figure";
import { Marquee, PauseButton } from "@/components/home/Hero";
import { Head, Logo, Marked, Photo } from "@/components/home/parts";
import { Closing, Faq, More, Ways, type Question } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { mentions, signalsFor } from "@/lib/home/data";
import { capital, jobsHref, KINDS, pickByKey, TOPIC_GROUPS, TOPICS } from "@/lib/home/signals";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Buying signals: companies ready for what you sell",
  description: "See which companies are working on SOC 2, a cloud migration or a new market, read from live job posts. Look up any topic for free.",
  alternates: { canonical: "/data/buying-signals" },
};

const POPULAR = ["SOC 2", "HIPAA", "demand generation", "cloud migration", "generative AI", "international expansion", "SEO", "fraud prevention", "clinical trials", "Six Sigma"];
const ICONS: Record<string, typeof Scale> = { rules: Scale, security: ShieldCheck, ai: Bot, marketing: Megaphone, sales: TrendingUp, growth: Globe, projects: Rocket, data: ChartColumn, operations: Factory, finance: CreditCard, health: HeartPulse, retail: ShoppingBag, climate: Leaf };
const USES = [
  { icon: Target, name: "Fill your list with companies that fit", line: "Search the problem you solve. The companies that come up have written about it in their own words.", link: "How to find customers", href: "/solutions/find-customers" },
  { icon: Timer, name: "Reach out early", line: "Companies often hire before they choose a supplier. Getting in touch then gives you time to be helpful.", link: "Companies making a first sales hire", href: "/?signal=first-sales-hire#find" },
  { icon: ChartLine, name: "Choose who to call first", line: "A company with four posts about one topic is probably further along than a company with one. Start there.", link: "Fill in your accounts", href: "/solutions/enrich-accounts" },
  { icon: MessageCircle, name: "Write a message that fits", line: "Mention the project from the job post. People are more open to a note that's clearly about their work.", link: "See an agency example", href: "/solutions/agencies" },
];
const FAQ: Question[] = [
  ["What is a buying signal?", "It's a clue that a company may soon need something. For example, a company hiring someone to lead its SOC 2 audit may also need security software or an auditor."],
  ["How does Ocelot find them?", "It searches live job posts for topics like \"cloud migration.\" Each match shows the sentence it came from, so you can judge how serious it sounds."],
  ["Does a match mean the company is ready to buy?", "Not always. It means the company is working on that topic and is ready to pay someone to help, which is a good reason to start a conversation."],
  ["How is this different from website tracking?", "Some intent data comes from which web pages people read. That can show early interest across a wide group. Job posts show what a company has decided to spend money on, and anyone can check them. Many teams find the two work well together."],
  ["Which topics can I look up?", `There are ${TOPICS.length} topics with their own counts, in ${TOPIC_GROUPS.length} groups. You can type anything else too, and it opens as a search across every job post.`],
  ["Why is a topic I expected missing?", "Some words show up in nearly every post, or mostly in the small print. \"Phishing\" is one, because many posts warn about fake recruiters. We leave those out so the numbers mean something."],
  ["How often is it updated?", "Most job boards are checked at least once a day. Counts on this page are refreshed once a day too."],
];

export default async function BuyingSignals({ searchParams }: { searchParams: Promise<{ pick?: string | string[] }> }) {
  const { pick: asked } = await searchParams;
  const chosen = pickByKey(typeof asked === "string" ? asked : null);
  const start = chosen?.q && TOPICS.includes(chosen.q) ? chosen : pickByKey("soc-2")!;
  const keys = ["cloud-migration", "international-expansion", "hipaa", "demand-generation"];
  const [first, ...feeds] = await Promise.all([start, ...keys.map((k) => pickByKey(k)!)].map(signalsFor));
  const feed = [0, 1].flatMap((i) => feeds.flatMap((f, k) => (f.rows[i] ? [{ ...f.rows[i], topic: pickByKey(keys[k])!.label }] : [])));
  const proof = feeds[1].rows.find((r) => r.quote) ?? feeds[0].rows.find((r) => r.quote);
  const hires = KINDS.find((k) => k.key === "first")!.picks;

  return (
    <div className="hm">
      <section className="dh" id="look"><div className="w">
        <p className="eb">Buying signals</p>
        <h1>Find companies ready for <mark>what you sell</mark></h1>
        <p className="lede">When a company hires for a problem, it has already decided to spend money on it. Look up the problem you solve, and you&apos;ll see who&apos;s working on it right now.</p>
        <TermLookup names={TOPICS} suggested={POPULAR} start={start} first={first}
          label="Topic" hint="Type a topic, like SOC 2" sentence="Companies that mention" />
      </div></section>

      <section className="sx" id="types"><div className="w">
        <Head title="Browse by type">{TOPICS.length} topics in {TOPIC_GROUPS.length} groups, with the number of live job posts that mention each one.</Head>
        <Suspense fallback={<div className="big1 wait" />}><Types /></Suspense>
      </div></section>

      <section className="sx"><div className="w">
        <Head title="Why look at jobs?">Plenty of things hint that a company might buy. A job post is one of the clearest, and here&apos;s why.</Head>
        <div className="c3">
          <article><h3><span className="ib"><Timer size={18} aria-hidden /></span>It&apos;s happening now</h3><p>The job is open today, so the need is current. When the company fills it, the post comes down and drops off your list.</p></article>
          <article><h3><span className="ib"><Lightbulb size={18} aria-hidden /></span>It matters to them</h3><p>Hiring takes weeks of work. A company rarely goes through that for something it can ignore.</p></article>
          <article><h3><span className="ib"><Banknote size={18} aria-hidden /></span>There&apos;s money behind it</h3><p>A salary is a big yearly cost. If you can help with the same problem for less, or make that new hire more effective, it&apos;s worth a conversation.</p></article>
        </div>
      </div></section>

      <section className="sx"><div className="w">
        <Head title="Every signal has a source">You can see where each one came from and decide for yourself.</Head>
        <div className="c3 q3">
          <article>
            <h3>{TOPICS.length} topics with live counts</h3><p>From security audits to store openings.</p><More href="#types">See every topic</More>
            <div className="vz mqs"><Marquee>{[0, 1].flatMap((k) => TOPICS.filter((_, i) => i % 2 === 0).map((t) => <span key={k + t} className="g">{capital(t)}</span>))}</Marquee>
              <Marquee>{[0, 1].flatMap((k) => TOPICS.filter((_, i) => i % 2 === 1).map((t) => <span key={k + t} className="g">{capital(t)}</span>))}</Marquee></div>
          </article>
          <article>
            <h3>Read from live posts</h3><p>These companies describe the work below in jobs that are open today.</p><More href="/jobs">Search the posts</More>
            <ul className="vz feed">{feed.slice(0, 5).map((r) => <li key={r.slug + r.topic}><Logo name={r.company} src={r.logo} /><span><b>{r.company}</b> mentions {r.topic}</span></li>)}</ul>
          </article>
          <article>
            <h3>The sentence behind it</h3><p>Reading the exact words tells you whether it&apos;s a big project or a passing mention.</p>
            <div className="vz quo">{proof?.quote ? <><p><b>{proof.company}</b></p><p className="qt"><Marked quote={proof.quote} /></p></> : <Figure name="reader" />}</div>
          </article>
          <article>
            <h3>First hires</h3><p>A company&apos;s first salesperson or first marketer usually needs new tools and outside help.</p>
            <ul className="vz lst">{hires.map((p) => <li key={p.key}><Link href={jobsHref(p.q!)} prefetch={false}>{capital(p.label)}</Link></li>)}</ul>
          </article>
          <article className="yb w2"><h3>See who stands out</h3><p>Each block is a company in your market. The right topic brings the ones that need you to the front.</p><Figure name="field" /><PauseButton /></article>
        </div>
      </div></section>

      <section className="sx"><div className="w">
        <Head title="Turn a signal into a conversation">You don&apos;t need a big list to begin. A handful of companies with a clear reason to talk is a good start.</Head>
        <div className="c2">{USES.map(({ icon: Icon, name, line, link, href }) => <article key={name}><h3><span className="ib"><Icon size={18} aria-hidden /></span>{name}</h3><p>{line}</p><More href={href}>{link}</More></article>)}</div>
      </div></section>

      <section className="sx"><div className="w"><div className="jb flip">
        <Photo name="marketing" alt="A man in glasses explaining an idea over his laptop" />
        <div><h2>Sell to a market you know?</h2><p>We&apos;ve put together the clues to look for in software, banking, healthcare and retail, so you can start with topics that fit your buyers.</p>
          <Link href="/solutions#market" className="b k">Choose your market</Link></div>
      </div></div></section>

      <Ways />
      <Faq items={FAQ} photo="hired" alt="A smiling man resting his head on his hand" />
      <Closing use="webhooks" title="Know when a company needs you" text="Looking up topics is free today. For alerts and lists, leave your email and we'll write when there's something to try." />
    </div>
  );
}

async function Types() {
  const n = await mentions();
  return (
    <div className="ty">
      {TOPIC_GROUPS.map((g) => {
        const Icon = ICONS[g.key];
        return (
          <article key={g.key}>
            <h3><span className="ib"><Icon size={18} aria-hidden /></span>{g.name}</h3><p>{g.line}</p>
            <ul>{[...g.topics].sort((a, b) => (n[b] ?? 0) - (n[a] ?? 0)).map((t) => <li key={t}><Link href={jobsHref(t)} prefetch={false} rel="nofollow">{capital(t)}{n[t] ? <span>{n[t].toLocaleString("en-US")}</span> : null}</Link></li>)}</ul>
          </article>
        );
      })}
    </div>
  );
}
