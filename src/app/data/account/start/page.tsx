import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY_CREDITS } from "@/lib/dataPacks";
import { Code } from "../Code";

export const metadata: Metadata = { title: "First steps", robots: { index: false } };

const call = (what: string, body?: string) => `curl https://api.joinocelot.com/v1/${what} \\
  -H "Authorization: Bearer YOUR_KEY"${body ? ` \\
  -d '${body}'` : ""}`;

const FILTERS: [string, string, string][] = [
  ["words", '"salesforce"', "Text in the title, the job post or the company's name"],
  ["countries", '["CA", "US"]', "Where people can be hired"],
  ["city", '"toronto"', "An office in this city"],
  ["region", '"US-TX"', "A US state or Canadian province"],
  ["workplaces", '["remote"]', "on_site, hybrid or remote"],
  ["areas", '["sales"]', "The kind of work"],
  ["role", '"account_executive"', "A more exact kind of work"],
  ["levels", '["senior", "lead"]', "From intern to executive"],
  ["types", '["full_time"]', "Full time, contract and so on"],
  ["industry", '"software"', "The company's industry, when Ocelot knows it"],
  ["company", '"0019c568-..."', "One company, by its id"],
  ["has_pay", "true", "Only jobs that show pay"],
  ["min_pay", "80000", "Yearly pay reaches this much, in the job's own currency"],
  ["no_agencies", "true", "Leaves out jobs from recruiting agencies"],
  ["posted_after", '"2026-12-15"', "The employer posted it on this day or later. Jobs with no posting date are left out"],
  ["first_seen_after", '"2026-12-15T09:00:00Z"', "Ocelot first saw it after this time"],
  ["first_seen_before", '"2026-12-20"', "Ocelot first saw it before this time"],
];

// Only for companies. api.cjs reads both lists and tries every example.
const COMPANY_FILTERS: [string, string, string][] = [
  ["tools", '["salesforce", "hubspot"]', "Names any of these tools"],
  ["all_tools", '["snowflake", "dbt"]', "Names every one of these tools"],
  ["without_tools", '["hubspot"]', "Hasn't named any of these since we started looking"],
  ["topics", '["soc_2"]', "Works on any of these topics"],
  ["signals", '["first_hire"]', "Shows any of these buying signals"],
  ["new_since", '"2026-12-15"', "A tool, topic or signal you asked for is new since this day. Use it with one of the four above"],
  ["min_open_jobs", "10", "Has at least this many open jobs"],
  ["max_open_jobs", "200", "Has at most this many open jobs"],
];

const P = "mt-2 max-w-[640px] text-body text-muted";
const C = ({ children }: { children: string }) => <code className="break-words font-bold text-ink">{children}</code>;

function Filters({ list }: { list: [string, string, string][] }) {
  return (
    <dl className="mt-4 max-w-[760px] divide-y divide-border border border-border bg-surface rounded-[var(--radius-card)]">
      {list.map(([name, example, what]) => (
        <div key={name} className="grid gap-x-6 gap-y-1 px-5 py-3 md:grid-cols-[300px_1fr]">
          <dt className="min-w-0 break-words text-meta"><code><b>{name}</b>: {example}</code></dt>
          <dd className="text-body">{what}</dd>
        </div>
      ))}
    </dl>
  );
}

// For the people trying the API before it opens. The full docs come with the launch (docs/m16-jobs-api.md, part 6).
export default function FirstSteps() {
  return (
    <div className="flex min-w-0 flex-col gap-10">
      <div>
        <h1 className="text-title font-bold">Get your first jobs and companies</h1>
        <p className={P}>You&apos;ll go from a key to real data in a few minutes. You can paste these examples into a terminal, which is the app on your computer for typing commands. Any programming language works too.</p>
      </div>

      <section aria-labelledby="s1">
        <h2 id="s1" className="text-card font-bold">1. Count first, because it&apos;s free</h2>
        <p className={P}><Link href="/data/account" className="underline">Make a key</Link>, then put it where the example says YOUR_KEY. This tells you how many open jobs match, so you know what a search would cost.</p>
        <Code label="Count jobs">{call("jobs/count", '{"words": "salesforce", "countries": ["CA"]}')}</Code>
      </section>

      <section aria-labelledby="s2">
        <h2 id="s2" className="text-card font-bold">2. Get the jobs</h2>
        <p className={P}>The same filters give you the jobs themselves, newest first. Each job costs one credit, and it&apos;s free again for 90 days. Try a small limit at first, so you can look at the answer before you spend more.</p>
        <Code label="Search jobs">{call("jobs/search", '{"words": "salesforce", "countries": ["CA"], "limit": 5}')}</Code>
        <p className={P}>You can ask for up to 100 jobs at a time. When there are more, the answer has a <C>next</C> value. Send it back with the same filters to get the following page.</p>
      </section>

      <section aria-labelledby="companies">
        <h2 id="companies" className="text-card font-bold">3. Find companies by what their jobs say</h2>
        <p className={P}>Ocelot reads every live job post for the tools it names, the projects it talks about and the signs that a company may soon need help. You can search for companies by any of those. This finds companies in the US that name Salesforce and are hiring in sales.</p>
        <Code label="Count companies (free)">{call("companies/count", '{"tools": ["salesforce"], "countries": ["US"], "areas": ["sales"]}')}</Code>
        <Code label="Search companies">{call("companies/search", '{"tools": ["salesforce"], "countries": ["US"], "areas": ["sales"], "limit": 2}')}</Code>
        <p className={P}>Each company costs {COMPANY_CREDITS} credits, and it&apos;s free again for 90 days. You&apos;ll get all of its tools, topics and signals, even the ones you didn&apos;t ask for. Each one has the day we first and last saw it and a job post as proof. For the first five you searched for, <C>quote</C> is the sentence that names it, so you can check what it really says. Some posts ask for &quot;HubSpot or similar,&quot; for example.</p>
        <p className={P}>If you already know the company, look up its id by name and ask for it directly. This one shows the sentence for every tool and topic.</p>
        <Code label="Find a company's id by its name (free)">{call('companies?q=acme')}</Code>
        <Code label="Get one company">{call('companies/PUT-A-COMPANY-ID-HERE')}</Code>
      </section>

      <section aria-labelledby="s3">
        <h2 id="s3" className="text-card font-bold">4. Stay up to date</h2>
        <p className={P}>For new jobs every day, search with <C>first_seen_after</C> and go back two days. Some job boards take a while to read, so that overlap catches the late ones. The jobs you already have don&apos;t cost anything.</p>
        <p className={P}>For companies, <C>new_since</C> finds the ones where a tool or signal just showed up. We go through every tool, topic and signal about once a day, so checking once a day is plenty.</p>
        <p className={P}>To take down jobs that closed, send the ids you have, up to 1,000 at a time. It&apos;s free. <C>removed</C> means the job can&apos;t be shown any more, so please take it down.</p>
        <Code label="Check jobs you have">{call("jobs/status", '{"ids": ["PUT-A-JOB-ID-HERE"]}')}</Code>
      </section>

      <section aria-labelledby="s4">
        <h2 id="s4" className="text-card font-bold">Filters</h2>
        <p className={P}>Use as many as you like, and a job has to fit all of them. A misspelled one gives you an error instead of the wrong results, so a typo never costs you credits.</p>
        <Filters list={FILTERS} />
        <h3 className="mt-8 text-body font-bold">Only for companies</h3>
        <p className={P}>A company search takes these too. It also takes every filter above except <C>company</C>, and those describe one open job. So <C>countries</C> and <C>areas</C> together find a company with a sales job in the US.</p>
        <Filters list={COMPANY_FILTERS} />
        <Code label="Every tool, topic, signal, country, city, area, role and industry you can use (free)">{call("lists")}</Code>
      </section>

      <section aria-labelledby="s5">
        <h2 id="s5" className="text-card font-bold">Good to know</h2>
        <ul className="mt-2 flex max-w-[640px] list-disc flex-col gap-2 pl-5 text-body">
          <li>Free accounts can make 2 calls a second and 500 a day. The headers of each answer say how many you have left.</li>
          <li>When a page costs more than you have, nothing is sent and nothing is charged. We&apos;ll email you when your <Link href="/data/account/credits" className="underline">credits</Link> run low, so it doesn&apos;t come as a surprise.</li>
          <li>What a company&apos;s posts don&apos;t say, we can&apos;t see. So <C>without_tools</C> means no post has named the tool, and the company may still use it.</li>
          <li>Recruiting agencies often name their clients&apos; tools. <C>no_agencies</C> leaves out the ones we know about.</li>
          <li>Each job lists the tools and topics in its own text too, at no extra cost.</li>
          <li>Email addresses and phone numbers are taken out of the job text, to protect the people named in it.</li>
          <li><C>posted_at</C> is empty when the employer&apos;s job board doesn&apos;t give a date. <C>first_seen_at</C> is always there.</li>
          <li><C>GET /v1/jobs/ID</C> gives you one job, and <C>GET /v1/credits</C> shows your credits and your use by day.</li>
        </ul>
        <p className={P}>If something looks wrong or you wish it did more, write to hello@joinocelot.com. We read every message, and we&apos;d love to see what you build.</p>
      </section>
    </div>
  );
}
