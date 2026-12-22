import { Briefcase, Building2, Radar, Rocket } from "lucide-react";
import Link from "next/link";
import { Name } from "@/components/home/parts";
import { apiDoors } from "@/lib/apiDoors";
import { answerFields, callFor, exampleOf, filtersFor, kindOf, LISTS, PACKS, sampleFor, script, shapeOf, SIGNALS, SYSTEMS } from "@/lib/apiDocs/content";
import { inline, type Block } from "@/lib/apiDocs/markdown";
import type { DocPage } from "@/lib/apiDocs/pages";
import { pretty } from "@/lib/apiDocs/samples";
import { API, CALLS, ERRORS, errorsOf, HEADERS, type Field, type Filter } from "@/lib/apiDocs/spec";
import { CodeBox } from "./CodeBox";
import { Lookup } from "./Lookup";

// Draws one page of the docs: the words from content/api-docs and the parts made from spec.ts.
const LINK = "underline underline-offset-2 hover:no-underline";
const CARD = "border border-border bg-surface rounded-[var(--radius-card)]";
export function Words({ text }: { text: string }) {
  return inline(text).map((p, i) => {
    if (p.kind === "code") return <code key={i} className="break-words bg-canvas px-1 py-0.5 text-[0.9em] rounded-[var(--radius-control)]">{p.text}</code>;
    if (p.kind === "bold") return <strong key={i}>{p.text}</strong>;
    if (p.kind === "link") return p.href.startsWith("/") && !/\.\w+$/.test(p.href) ? <Link key={i} href={p.href} prefetch={false} className={LINK}>{p.text}</Link> : <a key={i} href={p.href} className={LINK}>{p.text}</a>;
    return p.text;
  });
}

const MARK = { GET: "bg-info-bg text-info", POST: "bg-success-bg text-success" };
const Method = ({ children }: { children: "GET" | "POST" }) => <span className={`inline-flex shrink-0 items-center px-2 text-label font-bold leading-6 rounded-[var(--radius-control)] ${MARK[children]}`}>{children}</span>;
const Code = ({ children }: { children: string }) => <code className="break-words font-bold">{children}</code>;
const Kind = ({ children }: { children: string }) => <span className="text-meta text-muted">{children}</span>;
const Choices = ({ words }: { words?: readonly string[] }) => (words ? <p className="mt-1.5 flex flex-wrap gap-1.5">{words.map((w) => <code key={w} className="bg-canvas px-1.5 py-0.5 text-[13px] rounded-[var(--radius-control)]">{w}</code>)}</p> : null);

const VALUES: Record<string, [string, string]> = {
  tools: ["/docs/api/tools-and-topics#tools", "See every tool"], topics: ["/docs/api/tools-and-topics#topics", "See every topic"], signals: ["/docs/api/tools-and-topics#signals", "See every signal"],
  countries: ["/docs/api/places-and-words#countries", "See every country"], cities: ["/docs/api/places-and-words#cities", "See every city"], regions: ["/docs/api/places-and-words#states-and-provinces", "See every state and province"],
  areas: ["/docs/api/places-and-words#areas", "See every area"], roles: ["/docs/api/places-and-words#roles", "See every role"], industries: ["/docs/api/places-and-words#industries", "See every industry"],
};
function Filters({ list, inAddress }: { list: Filter[]; inAddress: boolean }) {
  return (
    <dl className={`mt-4 divide-y divide-border ${CARD}`}>
      {list.map((f) => (
        <div key={f.name} id={f.name} className="scroll-mt-4 px-4 py-3 target:bg-tint sm:px-5">
          <dt className="flex flex-wrap items-baseline gap-x-3"><Code>{f.name}</Code><Kind>{kindOf(f)}</Kind></dt>
          <dd className="mt-1">
            {f.what}
            <Choices words={f.words} />
            <p className="mt-1.5 break-words text-meta text-muted">Example: <code className="text-ink">{inAddress ? `?${f.name}=${f.example}` : String(f.example).length > 60 ? `"${String(f.example).slice(0, 32)}…"` : pretty(f.example)}</code>{f.from ? <> <Link href={VALUES[f.from][0]} prefetch={false} className={`ml-2 ${LINK}`}>{VALUES[f.from][1]}</Link></> : null}</p>
          </dd>
        </div>
      ))}
    </dl>
  );
}
function Fields({ list, ids = false }: { list: Field[]; ids?: boolean }) {
  return (
    <dl className={`mt-4 divide-y divide-border ${CARD}`}>
      {list.map((f) => (
        <div key={f.name} id={ids ? f.name : undefined} className="scroll-mt-4 px-4 py-3 target:bg-tint sm:px-5">
          <dt className="flex flex-wrap items-baseline gap-x-3"><Code>{f.name}</Code><Kind>{kindOf(f)}</Kind></dt>
          <dd className="mt-1">{f.what}<Choices words={f.words} />{f.of ? <Inside list={f.of} /> : null}</dd>
        </div>
      ))}
    </dl>
  );
}
const Inside = ({ list }: { list: Field[] }) => (
  <dl className="mt-3 flex flex-col gap-3 border-l-2 border-line pl-4">
    {list.map((f) => (
      <div key={f.name}>
        <dt className="flex flex-wrap items-baseline gap-x-3"><Code>{f.name}</Code><Kind>{kindOf(f)}</Kind></dt>
        <dd>{f.what}<Choices words={f.words} />{f.of ? <Inside list={f.of} /> : null}</dd>
      </div>
    ))}
  </dl>
);

const START = [
  { icon: Rocket, href: "/docs/api/quickstart", name: "Get your first jobs", line: "From no key to real data in about 5 minutes." },
  { icon: Briefcase, href: "/docs/api/search-jobs", name: "Search jobs", line: "Every filter, with examples you can copy." },
  { icon: Building2, href: "/docs/api/find-companies", name: "Find companies to sell to", line: "Build a list from the tools and projects in their job posts." },
  { icon: Radar, href: "/docs/api/watch-companies", name: "Watch for new tools", line: "Hear about it when a company starts something new." },
];

function Grid({ label, head, rows, right = [] }: { label: string; head: string[]; rows: string[][]; right?: boolean[] }) {
  const side = (i: number) => (right[i] ? "text-right" : "text-left");
  return (
    <div tabIndex={0} role="group" aria-label={label} className={`relative mt-4 overflow-x-auto ${CARD}`}>
      <table className="w-full border-collapse text-meta">
        <thead><tr>{head.map((h, i) => <th key={i} scope="col" className={`border-b border-border bg-soft px-4 py-2.5 align-bottom ${side(i)}`}><Words text={h} />{h ? null : <span className="sr-only">What</span>}</th>)}</tr></thead>
        <tbody>{rows.map((r, n) => <tr key={n} className="border-b border-line last:border-0">{r.map((c, i) => <td key={i} className={`px-4 py-2.5 align-top ${side(i)}`}><Words text={c} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

async function Doors() {
  const { open } = await apiDoors();
  if (open) return null;
  return (
    <p className={`mt-6 bg-tint px-4 py-3 ${CARD}`}>
      The API is open to a small group of testers for now, so you can make a key once we&apos;ve invited you. <Link href="/early-access?use=api" className={LINK}>Ask for early access</Link>, and we&apos;ll email you when there&apos;s a place. Until then, you&apos;re welcome to read everything here.
    </p>
  );
}

function Part({ page, name, arg }: { page: DocPage; name: string; arg: string }) {
  switch (name) {
    case "doors": return <Doors />;
    case "cards": return (
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {START.map(({ icon: Icon, href, name: title, line }) => (
          <li key={href}><Link href={href} className={`flex h-full gap-3 p-4 hover:bg-canvas ${CARD}`}><Icon size={20} aria-hidden className="mt-0.5 shrink-0" /><span><b className="block">{title}</b><span className="block text-meta text-muted">{line}</span></span></Link></li>
        ))}
      </ul>
    );
    case "call": {
      const c = callFor(page, "");
      return (
        <>
          <p className="mt-3 text-lede">{c.what}</p>
          <div className={`mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 ${CARD}`}>
            <span className="flex min-w-0 items-center gap-3"><Method>{c.method}</Method><code className="min-w-0 break-all font-bold">{API}{c.path}</code></span>
            <span className="text-meta text-muted sm:ml-auto">Cost: <b className="text-ink">{c.cost}</b></span>
          </div>
        </>
      );
    }
    case "calls": return (
      <ul className={`mt-4 divide-y divide-border ${CARD}`}>
        {CALLS.map((c) => (
          <li key={c.id}>
            <Link href={`/docs/api/${c.page}`} prefetch={false} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-canvas sm:flex-nowrap sm:px-5">
              <span className="w-[52px]"><Method>{c.method}</Method></span>
              <span className="min-w-0 flex-1"><b className="block">{c.name}</b><code className="block break-all text-meta text-muted">/v1{c.path}</code></span>
              <span className="text-meta max-sm:w-full max-sm:pl-16">{c.cost}</span>
            </Link>
          </li>
        ))}
      </ul>
    );
    case "sample": return <CodeBox tabs={sampleFor(page, arg)} name="Example" />;
    case "answer": return <CodeBox tabs={[{ lang: "json", label: "Answer", code: pretty(callFor(page, arg).answer) }]} />;
    case "example": return <CodeBox tabs={[{ lang: "json", label: arg === "job" ? "A job" : "A company", code: exampleOf(arg) }]} />;
    case "script": return <CodeBox tabs={script(arg)} name={`Script: ${arg}`} />;
    case "filters": return <Filters list={filtersFor(page, arg)} inAddress={callFor(page, "").method === "GET"} />;
    case "fields": return <Fields list={answerFields(callFor(page, ""))} />;
    case "shape": return <Fields list={shapeOf(arg)} ids />;
    case "problems": return (
      <>
        <h2 id="errors" className="mt-12 scroll-mt-4 text-card font-bold md:text-[24px] md:leading-8">Errors</h2>
        <p className="mt-3">These can come back from this call. The message always says what went wrong, and <Link href="/docs/api/errors" prefetch={false} className={LINK}>Errors</Link> has more on each one.</p>
        <Grid label="Errors" head={["Status", "Code", "When"]} rows={errorsOf(callFor(page, "")).map((e) => [String(e.status), `[${e.code}](/docs/api/errors#${e.code})`, e.when])} />
      </>
    );
    case "errors": return (
      <dl className={`mt-4 divide-y divide-border ${CARD}`}>
        {ERRORS.map((e) => (
          <div key={e.code} id={e.code} className="scroll-mt-4 px-4 py-3 target:bg-tint sm:px-5">
            <dt className="flex flex-wrap items-baseline gap-x-3"><Code>{e.code}</Code><Kind>{`Status ${e.status}`}</Kind></dt>
            <dd className="mt-1">{e.when} {e.fix}</dd>
          </div>
        ))}
      </dl>
    );
    case "headers": return <Grid label="Headers" head={["Header", "What it says"]} rows={HEADERS.map(([h, what]) => [`\`${h}\``, what])} />;
    case "packs": return <Grid label="Packs" head={["Credits", "Price"]} right={[false, true]} rows={PACKS.map((p) => [p.credits, p.price])} />;
    case "signals": return <Grid label="Signals" head={["Signal", "Id", "When a company has it"]} rows={SIGNALS.map((s) => [s.name, `\`${s.id}\``, s.more ?? ""])} />;
    case "terms": case "list": return <Lookup groups={LISTS[arg]} what={arg === "regions" ? "states and provinces" : arg} />;
    case "boards": return <ul className="mt-4 flex flex-wrap gap-2">{SYSTEMS.map((s) => <li key={s} className="flex items-center gap-2 border border-border px-3 py-1.5 text-meta font-bold rounded-[var(--radius-control)]"><Name>{s}</Name></li>)}</ul>;
    default: throw new Error(`The docs don't have a part called ${name}`);
  }
}

export function Body({ page, blocks }: { page: DocPage; blocks: Block[] }) {
  return blocks.map((b, i) => {
    switch (b.kind) {
      case "heading": return b.level === 2 ? <h2 key={i} id={b.id} className="mt-12 scroll-mt-4 text-card font-bold md:text-[24px] md:leading-8">{b.text}</h2> : <h3 key={i} id={b.id} className="mt-8 scroll-mt-4 text-[18px] font-bold leading-6">{b.text}</h3>;
      case "text": return <p key={i} className={i ? "mt-4" : "mt-3 text-lede"}><Words text={b.text} /></p>;
      case "list": { const List = b.ordered ? "ol" : "ul"; return <List key={i} className={`mt-4 flex flex-col gap-2 pl-6 ${b.ordered ? "list-decimal" : "list-disc"}`}>{b.items.map((x, n) => <li key={n}><Words text={x} /></li>)}</List>; }
      case "table": return <Grid key={i} label={`Table: ${b.head.filter(Boolean).join(", ")}`} head={b.head} rows={b.rows} right={b.right} />;
      case "code": return <CodeBox key={i} tabs={[{ lang: b.lang, label: b.title || "Example", code: b.code }]} />;
      case "part": return <Part key={i} page={page} name={b.name} arg={b.arg} />;
    }
  });
}
