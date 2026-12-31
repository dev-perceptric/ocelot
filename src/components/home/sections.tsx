import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { jobsByArea } from "@/lib/home/data";
import { API_START } from "@/lib/dataPacks";
import { readFilters } from "@/lib/search";
import { searchHref } from "@/lib/seo";
import { Figure } from "./Figure";
import { Head, Logo, Photo, plural } from "./parts";

// Sections the home page, the data pages and the solutions pages share.
export const EARLY = "/early-access";
export const byArea = (category: string) => searchHref({ ...readFilters({}), category });
export const More = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="ar">{children} <ArrowRight size={17} aria-hidden /></Link>;

const WAYS: { figure: string; name: string; line: string; use: string; note: string }[] = [
  { figure: "faders", name: "App", line: "Search and filter companies by tool, topic or team, then copy your list into a spreadsheet.", use: "app", note: "Filter by tool, topic, team or first hire" },
  { figure: "bricks", name: "API", line: "Search live jobs and companies from your own code, with the tools and signals behind each company.", use: "api", note: "Open now, with 250 free credits a month" },
  { figure: "drums", name: "Datasets", line: "Download everything as files, for when you'd like to study the whole market.", use: "datasets", note: "Updated as companies open and close jobs" },
  { figure: "domino", name: "Your CRM", line: "Send each new match to your CRM, which is the place you keep track of customers.", use: "crm", note: "So your team sees it where they already work" },
  { figure: "bell", name: "Alerts to your system", line: "Get a message sent to your own system when a company changes, so you don't have to check.", use: "webhooks", note: "New job, new tool or closed job" },
  { figure: "bubbles", name: "AI assistants", line: "Ask your AI assistant who's hiring or who uses a tool, and let it search Ocelot for you.", use: "assistant", note: "Ask in plain words" },
];

export function Ways() {
  return (
    <section className="sx" id="ways"><div className="w">
      <Head title="Use it where you already work">These are the ways we&apos;d like to bring you the data. The API is open to everyone, and the others are still plans. Tell us which one you&apos;d use, because your answer helps us decide what to build next.</Head>
      <div className="c3">
        {WAYS.map((x) => (
          <article key={x.name}><div className="vz"><Figure name={x.figure} /></div><h3>{x.name}</h3><p>{x.line}</p><p className="vn">{x.note}</p>{x.use === "api" ? <More href={API_START}>Get a free key</More> : <More href={`${EARLY}?use=${x.use}`}>I&apos;d use this</More>}</article>
        ))}
      </div>
    </div></section>
  );
}

export type Question = [string, string];
export function Faq({ items, photo = "faq", alt = "A woman laughing during a meeting" }: { items: Question[]; photo?: string; alt?: string }) {
  return (
    <section className="sx"><div className="w">
      <div className="hd2"><h2>Questions you might have</h2></div>
      <div className="fqw">
        <Photo name={photo} alt={alt} />
        <div className="fq">{items.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div>
    </div></section>
  );
}

// use: what the button asks for. The API is open, so that one goes to sign up. Everything else is still a plan, so it opens the form.
export function Closing({ title, text, use, children }: { title: string; text: string; use?: string; children?: ReactNode }) {
  return (
    <section className="ca"><div className="w">
      <Photo name="ctaL" alt="A woman in glasses laughing" className="cl" />
      <Photo name="ctaR" alt="A smiling man in a denim shirt" className="cr" />
      <Figure name="block" className="dk" />
      <h2>{title}</h2>
      <p>{text}</p>
      <Link href={use === "api" ? API_START : use ? `${EARLY}?use=${use}` : EARLY} className="b p">{use === "api" ? "Get a free API key" : "Tell us what you need"}</Link>
      {children}
    </div></section>
  );
}

// Companies hiring today, under the closing words.
export function Chips({ rows }: { rows: { company: string; slug: string; logo: string | null; open: number }[] }) {
  return <div className="ch">{rows.slice(0, 4).map((r) => <Link key={r.slug} href={`/companies/${r.slug}`} prefetch={false}><Logo name={r.company} src={r.logo} /><b>{r.company}</b>{plural(r.open, "open job")}</Link>)}</div>;
}

export async function Areas() {
  const areas = await jobsByArea();
  if (!areas.length) return null;
  const top = areas[0].jobs;
  return (
    <>
      <p className="cap2">Open jobs by type of work</p>
      <ul className="ab">
        {areas.slice(0, 12).map((a) => <li key={a.slug}><Link href={byArea(a.slug)} prefetch={false}><span>{a.name}</span><i><b style={{ width: `${(a.jobs / top) * 100}%` }} /></i><em>{a.jobs.toLocaleString("en-US")}</em></Link></li>)}
      </ul>
    </>
  );
}
