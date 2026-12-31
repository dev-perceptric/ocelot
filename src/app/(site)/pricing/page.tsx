import type { Metadata } from "next";
import { ArrowRight, Briefcase, Building2, Calculator, Layers, Lightbulb, Radar } from "lucide-react";
import Link from "next/link";
import { PricePicker } from "@/components/data/PricePicker";
import { Head, Name } from "@/components/home/parts";
import { Closing, Faq, More, type Question } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { apiDoors } from "@/lib/apiDoors";
import { COMPANY_CREDITS, DATA_PACKS, FREE_JOBS, PACK_MONTHS, REPEAT_DAYS } from "@/lib/dataPacks";
import { BOARDS } from "@/lib/home/signals";
import { dollars, PACKAGES } from "@/lib/packages";
import { TOOL_TERMS, TOPIC_TERMS } from "@/lib/terms";

export const metadata: Metadata = {
  title: "Pricing for the API and job posts",
  description: `Get jobs, company tech stacks and buying signals from the Ocelot API. ${FREE_JOBS} credits a month are free, and packs start at ${dollars(DATA_PACKS[0].cents)}. Posting a job starts at ${dollars(PACKAGES.standard.cents)}.`,
  alternates: { canonical: "/pricing" },
};

// Every price on Ocelot. Whether the API's packs can be bought is a switch in Admin (part 4 of docs/m16-jobs-api.md), which
// also refreshes this page. In between, it checks every 5 minutes.
export const revalidate = 300;

// What the API can be asked for, and what each costs. The calls are in src/lib/dataApi/server.ts.
const PARTS = [
  { icon: Briefcase, name: "Job search", cost: "1 credit per job", line: "Live jobs from companies' own career pages, with the place, the dates and the full text. You'll get the pay too, when the employer shares it.", link: "See the job data", href: "/data/jobs" },
  { icon: Building2, name: "Company search", cost: `${COMPANY_CREDITS} credits per company`, line: "Find companies by the tools they use, the work they have planned or the people they're hiring. Then narrow the list by country, team or number of open jobs.", link: "Browse companies", href: "/companies" },
  { icon: Layers, name: "Tech stacks", cost: "Included with each company", line: `Which of ${TOOL_TERMS.length} tools a company's job posts name, when Ocelot first and last saw each one, and the job post it came from.`, link: "Look up a tech stack", href: "/data/tech-stack" },
  { icon: Lightbulb, name: "Topics", cost: "Included with each company", line: `${TOPIC_TERMS.length} projects and problems, from moving to the cloud to getting ready for a SOC 2 audit. They tell you what a company is busy with.`, link: "Browse all signals", href: "/signals" },
  { icon: Radar, name: "Buying signals", cost: "Included with each company", line: "Clues that a company may soon need help, such as a first hire in a new team, a new leader or a new country.", link: "See buying signals", href: "/data/buying-signals" },
  { icon: Calculator, name: "Counts and checks", cost: "Free", line: "See how many jobs or companies match before you pay for them. You can also check whether the jobs you have are still open.", link: "How credits work", href: "#credits" },
];

const FREE_THINGS = [
  "Counting how many jobs or companies match, so you know the cost before you search",
  `The same job or company again within ${REPEAT_DAYS} days, on every key you have`,
  "Checking whether the jobs you already have are still open",
  "Looking up a company by name, and the lists of tools, topics, countries and roles",
];

const faq = (open: boolean, sales: boolean): Question[] => [
  ["Can I buy credits today?", sales ? "Yes. Make an account, pick a pack and pay by card on Stripe's page. Your credits usually arrive within a minute."
    : open ? "Not yet, but you can start for free. Every account gets 250 credits a month, and we'll put the packs on sale soon. If you need more before then, write to hello@joinocelot.com."
      : "Not yet. New sign-ups are paused for the moment. Leave your email and we'll write to you when they open again."],
  ["What is an API?", "It's a way for your software to ask ours for data. For example, your sales tool could ask Ocelot each morning which companies in Canada started naming Salesforce, and show them to your team. The API docs on this site show what that looks like, step by step."],
  ["What do I get for my credits?", `One credit gets you one full job: the title, places, dates, the job text and a link to the original post, along with the name of the company behind it. ${COMPANY_CREDITS} credits get you one company with everything its live job posts tell us, which is its tools, topics, buying signals and open jobs by team and country.`],
  ["How do you know which tools a company uses?", "We read its live job posts and note the tools they name. Each tool comes with a job post and the sentence it was in, so you can check it yourself. A mention usually means the company uses the tool, but some posts say \"HubSpot or similar,\" so it helps to read that sentence first."],
  ["How far back does the company data go?", "We started keeping these records in December 2026, so \"first seen\" can't be earlier than the oldest live job post we had then. Every day adds to it, and a tool stays on the company's record with its last date after the job post is gone."],
  ["Is this a subscription?", "No. You pay once for a pack, and nothing renews by itself. That way, you only come back when you need more."],
  ["Do credits run out over time?", `The free ones start fresh each month, so unused ones don't carry over. Bought credits last ${PACK_MONTHS} months, and we use whichever ones end soonest first.`],
  ["Can I get my money back?", "Yes, within 30 days, as long as you haven't used any credits from the pack. Write to hello@joinocelot.com from the email address on your account. After that, it depends on what happened, and the API terms list each case."],
  ["What can I do with the data?", "You can show jobs on your site, build the data into your product, or use it to find customers. The main thing you can't do is sell or pass on the data by itself. The API docs have a short page about it."],
  ["What happens when I don't have enough credits?", "If a page of results costs more than you have left, we don't send it and we don't charge you. You can ask for a smaller page, or add credits and try again."],
  ["How many calls can I make?", "A free account can make 2 calls a second and 500 a day. Once you've bought credits, that goes up to 5 a second with no daily limit."],
  ["Do the jobs include people's contact details?", "We take email addresses and phone numbers out of the job text, to protect the people named in it. The link to the original post is always there, so candidates can still apply."],
  ["What about files, alerts and AI assistants?", "Those are still plans, so they don't have prices yet. Let us know which one you'd use, because it helps us decide what to build next."],
];

export default async function Pricing() {
  const { open, sales } = await apiDoors();
  return (
    <div className="hm">
      <section className="dh"><div className="w">
        <h1>API <mark>pricing</mark></h1>
        <p className="lede">Bring live jobs, and what they say about the companies behind them, into your own software. Pick how many credits you need to see what it costs.</p>

        <PricePicker open={open} sales={sales} tools={TOOL_TERMS.length} topics={TOPIC_TERMS.length} />
        <p className="ask">Prices are in US dollars. Want to post a job instead? <Link href="#posting">See job board prices</Link></p>
        <p className="ask">Want to see how it works first? <Link href="/docs/api">Read the API docs</Link>. Have an account? <Link href="/data/account">Open it</Link>. The <Link href="/terms/api">API terms</Link> say what you can build.</p>
      </div></section>

      <section className="pb"><div className="w">
        <p>Jobs come straight from career pages built on</p>
        <div>{BOARDS.slice(0, 8).map((b) => <span key={b.name}><Name>{b.name}</Name></span>)}</div>
      </div></section>

      <section className="sx" id="data"><div className="w">
        <Head title="What you can ask for">A job post says a lot about the company that wrote it. The API gives you the jobs, and it also gives you what we learn from them, all from one credit balance.</Head>
        <div className="c3 pj">
          {PARTS.map(({ icon: Icon, name, cost, line, link, href }) => (
            <article key={name}><h3><span className="ib"><Icon size={18} aria-hidden /></span>{name}</h3><p className="co"><b>{cost}</b></p><p>{line}</p><More href={href}>{link}</More></article>
          ))}
        </div>
      </div></section>

      <section className="sx" id="credits"><div className="w">
        <Head title="You only pay for what's new">Most of what you&apos;ll do with the API is free. That makes it easier to try things out and keep your own list up to date.</Head>
        <div className="uc">
          <div className="one"><h3>Uses credits</h3><dl><div><dt>1 new job</dt><dd>1 credit</dd></div><div><dt>1 new company</dt><dd>{COMPANY_CREDITS} credits</dd></div></dl><p>A job or company counts as new when you haven&apos;t had it from us in the last {REPEAT_DAYS} days.</p></div>
          <div><h3>Free</h3><ul className="ck">{FREE_THINGS.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
      </div></section>

      <section className="sx" id="posting"><div className="w">
        <Head title="Job board prices">Posting a job is priced per listing, and it&apos;s always free for people who are looking for work.</Head>
        <div className="c3 pj">
          <article><h3>{PACKAGES.standard.name}</h3><p className="pp"><b>{dollars(PACKAGES.standard.cents)}</b> per job</p><p>Your job is live for 30 days, and you can keep applicants and notes in one place.</p><More href="/post-a-job">See what&apos;s included</More></article>
          <article><h3>{PACKAGES.featured.name}</h3><p className="pp"><b>{dollars(PACKAGES.featured.cents)}</b> per job</p><p>It comes with everything in Standard. Your job also shows first in search for 7 days and goes in the weekly job email.</p><More href="/post-a-job">See what&apos;s included</More></article>
          <article><h3>Job seekers</h3><p className="pp"><b>Free</b></p><p>Search every job and save the ones you like. You can also keep track of your applications, including those from other sites.</p><Link href="/jobs" className="ar">Find a job <ArrowRight size={17} aria-hidden /></Link></article>
        </div>
        <p className="ask ce">Founding employers post for free during the beta.</p>
      </div></section>

      <Faq items={faq(open, sales)} />
      <Closing use="api" title="Try it with your own idea" text={`You get ${FREE_JOBS} free credits every month, and you don't need a card. We'd love to see what you make with it.`} />
    </div>
  );
}
