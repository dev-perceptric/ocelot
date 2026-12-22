import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PricePicker } from "@/components/data/PricePicker";
import { Head, Name } from "@/components/home/parts";
import { Closing, Faq, More, type Question } from "@/components/home/sections";
import "@/components/home/home.css";
import "@/components/home/pages.css";
import { apiDoors } from "@/lib/apiDoors";
import { DATA_PACKS, FREE_JOBS, PACK_MONTHS, REPEAT_DAYS } from "@/lib/dataPacks";
import { BOARDS } from "@/lib/home/signals";
import { dollars, PACKAGES } from "@/lib/packages";

export const metadata: Metadata = {
  title: "Pricing for the jobs API and job posts",
  description: `Get ${FREE_JOBS} jobs a month free from the Ocelot jobs API, then buy packs from ${dollars(DATA_PACKS[0].cents)}. Posting a job starts at ${dollars(PACKAGES.standard.cents)}, and looking for one is free.`,
  alternates: { canonical: "/pricing" },
};

// Every price on Ocelot. Whether the API's packs can be bought is a switch in Admin (part 4 of docs/m16-jobs-api.md), which
// also refreshes this page. In between, it checks every 5 minutes.
export const revalidate = 300;

const FREE_THINGS = [
  "Counting how many jobs match, so you know the cost before you search",
  `The same job again within ${REPEAT_DAYS} days, on every key you have`,
  "Checking whether the jobs you already have are still open",
  "Looking up companies, countries, job areas and roles",
];

const faq = (sales: boolean): Question[] => [
  ["Can I buy credits today?", sales ? "Yes. Make an account, pick a pack and pay by card on Stripe's page. Your credits usually arrive within a minute."
    : "Not yet. A small group of testers is using the API for free right now, and we'd like to fix what they find first. If you ask for early access, we'll email you when it opens."],
  ["What is an API?", "It's a way for your software to ask ours for data. For example, your website could ask Ocelot for new sales jobs in Canada each morning and show them on a page."],
  ["What do I get for one credit?", "One full job: the title, places, dates, the job text and a link to the original post, along with the company behind it. You'll also get the pay when the employer shares it."],
  ["Is this a subscription?", "No. You pay once for a pack, and nothing renews by itself. That way, you only come back when you need more."],
  ["Do credits run out over time?", `The free ones start fresh each month, so unused ones don't carry over. Bought credits last ${PACK_MONTHS} months, and we use whichever ones end soonest first.`],
  ["What happens when I don't have enough credits?", "If a page of jobs costs more than you have left, we don't send it and we don't charge you. You can ask for fewer jobs, or add credits and try again."],
  ["How many calls can I make?", "A free account can make 2 calls a second and 500 a day. Once you've bought credits, that goes up to 5 a second with no daily limit."],
  ["Do the jobs include people's contact details?", "We take email addresses and phone numbers out of the job text, to protect the people named in it. The link to the original post is always there, so candidates can still apply."],
  ["What about files, alerts and the other ways to use the data?", "Those are still plans, so they don't have prices yet. Let us know which one you'd use through early access, because it helps us decide what to build next."],
];

export default async function Pricing() {
  const { open, sales } = await apiDoors();
  return (
    <div className="hm">
      <section className="dh"><div className="w">
        <h1>Jobs API <mark>pricing</mark></h1>
        <p className="lede">Bring live job posts into your own software. Pick how many you need to see what it costs.</p>

        <PricePicker open={open} sales={sales} />
        <p className="ask">Prices are in US dollars. Want to post a job instead? <Link href="#posting">See job board prices</Link></p>
        <p className="ask">Already invited? <Link href="/data/account">Open your account</Link></p>
      </div></section>

      <section className="pb"><div className="w">
        <p>Jobs come straight from career pages built on</p>
        <div>{BOARDS.slice(0, 8).map((b) => <span key={b.name}><Name>{b.name}</Name></span>)}</div>
      </div></section>

      <section className="sx" id="credits"><div className="w">
        <Head title="You only pay for new jobs">Most of what you&apos;ll do with the API is free. That makes it easier to try things out and keep your own list up to date.</Head>
        <div className="uc">
          <div className="one"><h3>Uses 1 credit</h3><p className="big">1 new job</p><p>A job counts as new when you haven&apos;t had it from us in the last {REPEAT_DAYS} days.</p></div>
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

      <Faq items={faq(sales)} />
      <Closing use="api" title="Would you like to try it early?" text="Tell us what you're building, and we'll email you when there's a place for you. We'd love to see what you make with it." />
    </div>
  );
}
