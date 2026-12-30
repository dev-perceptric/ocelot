// The blog (docs/m18-blog.md): one Markdown file per post in content/blog, read ahead of time when the site is built.
// Posts use the same small Markdown as the docs (src/lib/apiDocs/markdown.ts). Plain functions, so tests can load them.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parse, plain, slugOf, type Block } from "./apiDocs/markdown.ts";

export const TOPICS = { data: "Hiring data", hiring: "Hiring" } as const;
export const KINDS = { "best-of": "Best of", alternatives: "Alternatives", versus: "Head to head" } as const;
export type Topic = keyof typeof TOPICS;
export type Kind = keyof typeof KINDS;
export type Post = {
  slug: string; title: string; seo: string; description: string; lead: string; topic: Topic; kind: Kind;
  publish: string; date: string; updated: string; alt: string; related: string[]; blocks: Block[]; minutes: number; tools: { name: string; id: string }[];
};
export type Pick = { need: string; tool: string; why: string };

const FOLDER = path.join(process.cwd(), "content", "blog"), PUBLIC = path.join(process.cwd(), "public", "blog");
const NEEDED = ["title", "seo", "description", "lead", "topic", "kind", "publish", "updated", "alt"];
const day = /^\d{4}-\d{2}-\d{2}$/, moment = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/;
// The day a moment falls on where most readers are.
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/New_York" });

export function readPost(slug: string, source: string): Post {
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source) ?? [];
  if (!head) throw new Error(`${slug}: the lines at the top are missing`);
  const at = Object.fromEntries(head.split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  for (const k of NEEDED) if (!at[k]) throw new Error(`${slug}: "${k}" is missing`);
  if (!(at.topic in TOPICS) || !(at.kind in KINDS)) throw new Error(`${slug}: this topic or kind isn't on the list`);
  if (!moment.test(at.publish) || !day.test(at.updated)) throw new Error(`${slug}: "publish" looks like 2026-12-30T14:07:00Z and "updated" like 2026-12-30`);
  const blocks = parse(body), heads = blocks.flatMap((b) => (b.kind === "heading" ? [b] : []));
  return {
    slug, title: at.title, seo: at.seo, description: at.description, lead: at.lead, topic: at.topic as Topic, kind: at.kind as Kind, publish: at.publish, date: dayOf(at.publish), updated: at.updated > dayOf(at.publish) ? at.updated : dayOf(at.publish), alt: at.alt,
    related: (at.related ?? "").split(",").map((s) => s.trim()).filter(Boolean),
    blocks, minutes: Math.max(1, Math.round(body.split(/\s+/).length / 230)),
    tools: heads.flatMap((h) => { const m = /^\d+\. (.+)$/.exec(h.text); return h.level === 3 && m ? [{ name: m[1], id: h.id }] : []; }),
  };
}

// Every post on file, newest first, with the ones still waiting for their time.
export const allPosts = (): Post[] => readdirSync(FOLDER).filter((f) => f.endsWith(".md")).map((f) => readPost(f.slice(0, -3), readFileSync(path.join(FOLDER, f), "utf8")))
  .sort((a, b) => b.publish.localeCompare(a.publish) || a.title.localeCompare(b.title));

// The posts people can see: each one appears once its time has come.
export const livePosts = (now = Date.now()): Post[] => allPosts().filter((p) => Date.parse(p.publish) <= now);

export const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
export const shortDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

// What a card shows, kept apart from the post so the blog page can send it to the browser.
export type Card = { slug: string; title: string; description: string; topic: string; kind: string; date: string; minutes: number; tools: number; alt: string };
export const cardOf = (p: Post): Card => ({ slug: p.slug, title: p.title, description: p.description, topic: p.topic, kind: KINDS[p.kind], date: shortDate(p.date), minutes: p.minutes, tools: p.tools.length, alt: p.alt });

// A tool's logo and screenshot are found by its name: "HG Insights" is logos/hg-insights.webp and shots/hg-insights.webp.
export const toolKey = (name: string) => slugOf(name);
export const logoOf = (name: string) => (toolKey(name) === "ocelot" ? "/icon.svg" : existsSync(path.join(PUBLIC, "logos", `${toolKey(name)}.webp`)) ? `/blog/logos/${toolKey(name)}.webp` : null);
export const shotExists = (file: string) => existsSync(path.join(PUBLIC, "shots", `${file}.webp`));

// The questions under the "FAQs" heading, for the page and for search engines.
export function faqOf(blocks: Block[]): { q: string; a: string[] }[] {
  const from = blocks.findIndex((b) => b.kind === "heading" && b.level === 2 && b.id === "faqs"), out: { q: string; a: string[] }[] = [];
  if (from < 0) return out;
  for (const b of blocks.slice(from + 1)) {
    if (b.kind === "heading" && b.level === 2) break;
    if (b.kind === "heading") out.push({ q: b.text, a: [] });
    else if (b.kind === "text") out.at(-1)?.a.push(b.text);
  }
  return out;
}

export function picksOf(code: string): { ask: string; picks: Pick[] } {
  return JSON.parse(code) as { ask: string; picks: Pick[] };
}

// What search engines read about a post: the article, its list of tools, its questions and where it sits on the site.
export function postData(post: Post, site: string) {
  const url = `${site}/blog/${post.slug}`, us = { "@type": "Organization", name: "Ocelot", url: site }, faq = faqOf(post.blocks);
  return [
    { "@type": "Article", headline: post.title, description: post.description, image: `${site}/blog/${post.slug}.jpg`, datePublished: post.publish, dateModified: post.updated, author: us, publisher: us, mainEntityOfPage: url },
    { "@type": "BreadcrumbList", itemListElement: [["Blog", `${site}/blog`], [post.title, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })) },
    ...(post.tools.length ? [{ "@type": "ItemList", itemListElement: post.tools.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, url: `${url}#${t.id}` })) }] : []),
    ...(faq.length ? [{ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a.map(plain).join(" ") } })) }] : []),
  ];
}
