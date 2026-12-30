import { Check, Minus, Star } from "lucide-react";
import Link from "next/link";
import { Words } from "@/components/docs/Body";
import { ButtonLink } from "@/components/ui";
import type { Block } from "@/lib/apiDocs/markdown";
import { faqOf, logoOf, picksOf, shotExists, type Post } from "@/lib/blog";
import { PickOne } from "./PickOne";

// Draws one post: the words from content/blog, and the {{parts}} listed in docs/m18-blog.md.
const CARD = "border border-border rounded-[var(--radius-card)]";
const H2 = "mt-14 scroll-mt-6 text-[26px] font-black leading-[34px] md:text-[34px] md:leading-[42px]";

export function ToolLogo({ name, size = 40 }: { name: string; size?: number }) {
  const src = logoOf(name);
  // eslint-disable-next-line @next/next/no-img-element -- a small file of ours, already the right size
  return src ? <img src={src} alt="" width={size} height={size} className="shrink-0 border border-line bg-surface object-contain rounded-[var(--radius-card)]" style={{ width: size, height: size }} /> : null;
}

// {{shot builtwith | builtwith.com | What the picture shows}}: a picture of the tool's own page, in a plain browser frame.
function Shot({ arg }: { arg: string }) {
  const [file, site, caption] = arg.split("|").map((s) => s.trim());
  if (!caption || !shotExists(file)) throw new Error(`There's no picture for ${arg}`);
  return (
    <figure className="mt-6 font-[family-name:var(--font-ui)]">
      <div className={`overflow-hidden bg-surface ${CARD}`}>
        <div className="flex items-center gap-1.5 border-b border-border bg-canvas px-3 py-2">
          {[0, 1, 2].map((i) => <span key={i} aria-hidden className="size-2.5 rounded-full bg-border" />)}
          <span className="ml-2 truncate text-label text-muted">{site}</span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- made at the right size when the post was written */}
        <img src={`/blog/shots/${file}.webp`} alt={caption} width={1440} height={900} loading="lazy" className="block h-auto w-full" />
      </div>
      <figcaption className="mt-2 text-meta text-muted">{caption}</figcaption>
    </figure>
  );
}

const DOORS = {
  data: { title: "See which companies mention a tool", line: "Look up any tool in live job posts, and read the sentence behind each match. It's free, and you don't need an account.", href: "/data/tech-stack", button: "Look up a tool", more: ["/early-access?use=api", "Ask for early access to the API"] },
  hiring: { title: "Post your next job on Ocelot", line: "Your job stays live for 30 days, and applicants and notes sit in one place. Founding employers post free during the beta.", href: "/post-a-job", button: "Post a job", more: ["/pricing", "See pricing"] },
} as const;
export function Door({ topic }: { topic: Post["topic"] }) {
  const d = DOORS[topic];
  return (
    <aside className={`mt-10 bg-tint p-6 font-[family-name:var(--font-ui)] md:p-8 ${CARD}`}>
      <p className="text-card font-black md:text-[24px] md:leading-8">{d.title}</p>
      <p className="mt-2 max-w-[56ch] text-body">{d.line}</p>
      <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3"><ButtonLink href={d.href}>{d.button}</ButtonLink><Link href={d.more[0]} className="font-bold underline underline-offset-4 hover:no-underline">{d.more[1]}</Link></p>
    </aside>
  );
}

function Marks({ good, items }: { good: boolean; items: string[] }) {
  const Icon = good ? Check : Minus;
  return (
    <>
    <p className="mt-7 font-[family-name:var(--font-ui)] font-bold">{good ? "What works well" : "What to watch for"}</p>
    <ul className="mt-3 flex flex-col gap-3">
      {items.map((x) => (
        <li key={x} className="flex gap-3">
          <span aria-hidden className={`mt-[5px] flex size-5 shrink-0 items-center justify-center rounded-[var(--radius-control)] ${good ? "bg-brand text-ink" : "bg-canvas text-muted"}`}><Icon size={14} strokeWidth={3} /></span>
          <span><Words text={x} /></span>
        </li>
      ))}
    </ul>
    </>
  );
}

function Grid({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div tabIndex={0} role="group" aria-label={`Table: ${head.join(", ")}`} className={`mt-6 overflow-x-auto font-[family-name:var(--font-ui)] ${CARD}`}>
      <table className="w-full min-w-[620px] border-collapse text-[15px] leading-[22px]">
        <thead><tr>{head.map((h) => <th key={h} scope="col" className="border-b border-border bg-canvas px-4 py-3 text-left align-bottom">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-b border-line last:border-0">
              {r.map((c, i) => <td key={i} className={`px-4 py-3 align-top ${i ? "" : "font-bold"}`}>{i || !logoOf(c.replace(/[*[\]]|\(.*\)/g, "")) ? <Words text={c} /> : <span className="flex items-center gap-2.5"><ToolLogo name={c.replace(/[*[\]]|\(.*\)/g, "")} size={24} /><span><Words text={c} /></span></span>}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PostBody({ post }: { post: Post }) {
  const { blocks } = post, out: React.ReactNode[] = [], faqAt = blocks.findIndex((b) => b.kind === "heading" && b.id === "faqs");
  let mark: "" | "pros" | "cons" = "", inFaq = false;
  blocks.forEach((b: Block, i) => {
    if (b.kind === "heading" && b.level === 2) inFaq = i === faqAt;
    if (inFaq && i !== faqAt) return;
    switch (b.kind) {
      case "heading": {
        if (b.level === 2) { out.push(<h2 key={i} id={b.id} className={`font-[family-name:var(--font-ui)] ${H2}`}>{b.text}</h2>); break; }
        const tool = /^\d+\. (.+)$/.exec(b.text)?.[1];
        out.push(<h3 key={i} id={b.id} className={`scroll-mt-6 font-[family-name:var(--font-ui)] font-black ${tool ? "mt-14 flex items-center gap-3 border-t border-border pt-10 text-[24px] leading-8 md:text-[28px] md:leading-9" : "mt-9 text-[20px] leading-7"}`}>{tool ? <ToolLogo name={tool} /> : null}{b.text}</h3>);
        break;
      }
      case "text": out.push(<p key={i} className="mt-5"><Words text={b.text} /></p>); break;
      case "list": {
        if (mark) { out.push(<Marks key={i} good={mark === "pros"} items={b.items} />); mark = ""; break; }
        const List = b.ordered ? "ol" : "ul";
        out.push(<List key={i} className={`mt-5 flex flex-col gap-2.5 pl-6 marker:text-muted ${b.ordered ? "list-decimal" : "list-disc"}`}>{b.items.map((x) => <li key={x} className="pl-1"><Words text={x} /></li>)}</List>);
        break;
      }
      case "table": out.push(<Grid key={i} head={b.head} rows={b.rows} />); break;
      case "code": {
        if (b.lang !== "pick") throw new Error(`Posts can't show ${b.lang || "plain"} code yet`);
        const { ask, picks } = picksOf(b.code);
        out.push(<PickOne key={i} ask={ask} picks={picks.map((p) => { const t = post.tools.find((x) => x.name === p.tool); if (!t) throw new Error(`${p.tool} isn't in this post`); return { ...p, id: t.id, logo: logoOf(p.tool) }; })} />);
        break;
      }
      case "part":
        if (b.name === "shot") out.push(<Shot key={i} arg={b.arg} />);
        else if (b.name === "cta") out.push(<Door key={i} topic={post.topic} />);
        else if (b.name === "ours") out.push(<p key={i} className="mt-4 flex w-fit items-center gap-2 bg-tint px-3 py-1.5 font-[family-name:var(--font-ui)] text-meta font-bold rounded-[var(--radius-control)]"><Star size={15} aria-hidden /> This one is ours</p>);
        else if (b.name === "pros" || b.name === "cons") mark = b.name;
        else throw new Error(`Posts don't have a part called ${b.name}`);
    }
    if (i === faqAt) {
      out.push(
        <div key="faq" className="mt-6 border-t border-border font-[family-name:var(--font-ui)]">
          {faqOf(blocks).map((f) => (
            <details key={f.q} className="group border-b border-border">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-[18px] font-bold leading-6 [&::-webkit-details-marker]:hidden"><h3>{f.q}</h3><span aria-hidden className="text-[22px] leading-6 group-open:rotate-45">+</span></summary>
              <div className="pb-5 pr-8 text-body">{f.a.map((a) => <p key={a} className="mt-2 first:mt-0"><Words text={a} /></p>)}</div>
            </details>
          ))}
        </div>,
      );
    }
  });
  return out;
}
