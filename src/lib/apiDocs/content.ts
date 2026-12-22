// One page of the docs, read from content/api-docs, and everything made from the pages: their text version, the one file for
// AI assistants and what the search box looks through. The pages are made ahead of time, so this rarely runs for a visitor.
import { readFileSync } from "node:fs";
import path from "node:path";
import { COMPANY_CREDITS, DATA_PACKS, FREE_JOBS, PACK_MONTHS, REPEAT_DAYS } from "../dataPacks.ts";
import { BOARDS } from "../home/signals.ts";
import { dollars } from "../packages.ts";
import { CITIES, COUNTRIES } from "../places.ts";
import { REGIONS } from "../regions.ts";
import { CATEGORIES, INDUSTRIES, ROLES } from "../taxonomy.ts";
import { SIGNAL_TERMS, TOOL_TERMS, TOPIC_TERMS } from "../terms.ts";
import { parse, plain, type Block } from "./markdown.ts";
import { GROUPS, PAGES, pathOf, type DocPage } from "./pages.ts";
import { pretty, samples } from "./samples.ts";
import { CALLS, callOn, COMPANY_FIELDS, COMPANY_FILTERS, DOCS, ERRORS, errorsOf, EXAMPLE_COMPANY, EXAMPLE_JOB, HEADERS, JOB_FIELDS, JOB_FILTERS, type Call, type Field, type Filter } from "./spec.ts";

const FOLDER = path.join(process.cwd(), "content", "api-docs");
const file = (name: string) => readFileSync(path.join(FOLDER, name), "utf8");
export const script = (name: string) => [{ lang: "js", label: "JavaScript", code: file(`scripts/${name}.mjs`).trim() }, { lang: "python", label: "Python", code: file(`scripts/${name}.py`).trim() }] as const;

export const FILL = { free: FREE_JOBS, repeat: REPEAT_DAYS, company: COMPANY_CREDITS, months: PACK_MONTHS, tools: TOOL_TERMS.length, topics: TOPIC_TERMS.length, systems: BOARDS.length };
export const readPage = (page: DocPage): Block[] => parse(file(`${page.slug || "index"}.md`), FILL);

// ---------- What the {{parts}} stand for, shared by the pages and the text version ----------
export const callFor = (page: DocPage, id: string): Call => {
  const call = id ? CALLS.find((c) => c.path === `/${id}`) : callOn(page.slug);
  if (!call) throw new Error(`There's no call for ${id || page.slug}`);
  return call;
};
// {{sample jobs/count {"words": "x"}}}: the call, and what to send in place of its usual example.
export function sampleFor(page: DocPage, arg: string) {
  const [, id, send] = /^([\w/]*)\s*(\{.*\})?$/.exec(arg) ?? [];
  return samples(callFor(page, id ?? ""), send ? JSON.parse(send) as Record<string, unknown> : undefined);
}
const jobNames = new Set(JOB_FILTERS.map((f) => f.name)), companyNames = new Set(COMPANY_FILTERS.map((f) => f.name));
export const filtersFor = (page: DocPage, arg: string): Filter[] => {
  const call = callFor(page, ""), all = call.takes ?? (call.asks ? [call.asks] : []);
  return arg === "company" ? all.filter((f) => companyNames.has(f.name)) : arg === "jobs" ? all.filter((f) => !companyNames.has(f.name)) : all;
};
export const isJobFilter = (name: string) => jobNames.has(name);
// On a call's own page a job or a company isn't taken apart again: it has a page of its own.
export const answerFields = (call: Call): Field[] => call.gives.map((f) => (f.of && (f.of === JOB_FIELDS || f.of.includes(COMPANY_FIELDS[0])) ? { ...f, of: undefined } : f));
export const shapeOf = (what: string) => (what === "job" ? JOB_FIELDS : COMPANY_FIELDS);
export const exampleOf = (what: string) => pretty(what === "job" ? EXAMPLE_JOB : EXAMPLE_COMPANY);
export const kindOf = (f: { kind: string; list?: true; empty?: true }) => `${f.list ? "list of " : ""}${f.list ? ({ text: "texts", id: "ids", object: "objects", date: "dates" } as Record<string, string>)[f.kind] ?? f.kind : f.kind}${f.empty ? ", or null" : ""}`;

export type Item = { id: string; name: string; more?: string };
const named = (list: readonly { slug: string; name: string }[]): Item[] => list.map((x) => ({ id: x.slug, name: x.name }));
const nameOf = (list: Item[], id: string) => list.find((x) => x.id === id)?.name ?? id;
const countries: Item[] = COUNTRIES.map((c) => ({ id: c.country_code, name: c.name }));
export type ItemGroup = { name: string; items: Item[] };
const together = (all: { group: string; item: Item }[]): ItemGroup[] => [...new Set(all.map((x) => x.group))].map((name) => ({ name, items: all.filter((x) => x.group === name).map((x) => x.item) }));
export const LISTS: Record<string, ItemGroup[]> = {
  countries: [{ name: "", items: countries }],
  cities: together(CITIES.map((c) => ({ group: nameOf(countries, c.country_code), item: { id: c.slug, name: c.name } }))),
  regions: together(REGIONS.map((r) => ({ group: r.code.startsWith("CA-") ? "Canada" : "United States", item: { id: r.code, name: r.name } }))),
  areas: [{ name: "", items: named(CATEGORIES) }],
  roles: together(ROLES.map((r) => ({ group: nameOf(named(CATEGORIES), r.category), item: { id: r.slug, name: r.name } }))),
  industries: [{ name: "", items: named(INDUSTRIES) }],
  words: (["levels", "types", "workplaces"] as const).map((k) => ({ name: k[0].toUpperCase() + k.slice(1), items: (JOB_FILTERS.find((f) => f.name === k)?.words ?? []).map((w) => ({ id: w, name: w.replaceAll("_", " ") })) })),
  tools: together(TOOL_TERMS.map((t) => ({ group: t.group, item: { id: t.id, name: t.name } }))),
  topics: together(TOPIC_TERMS.map((t) => ({ group: t.group, item: { id: t.id, name: t.name } }))),
};
export const SIGNALS: Item[] = SIGNAL_TERMS.map((s) => ({ id: s.id, name: s.name, more: s.line }));
export const SYSTEMS = BOARDS.map((b) => b.name);
export const PACKS = DATA_PACKS.map((p) => ({ credits: p.credits.toLocaleString("en-US"), price: dollars(p.cents) }));

// ---------- The text version ----------
const cell = (s: string) => s.replaceAll("|", "\\|").replace(/\s*\n\s*/g, " ");
const table = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.map(cell).join(" | ")} |`).join("\n");
const fence = (lang: string, code: string) => `\`\`\`${lang}\n${code}\n\`\`\``;
const words = (f: { words?: readonly string[] }) => (f.words ? ` One of: ${f.words.join(", ")}.` : "");
const fieldRows = (fields: Field[], under = ""): string[][] => fields.flatMap((f) => [[`${under}${f.name}`, kindOf(f), f.what + words(f)], ...(f.of ? fieldRows(f.of, `${under}${f.name}${f.list ? "[]" : ""}.`) : [])]);
const listed = (groups: ItemGroup[]) => groups.map((g) => `${g.name ? `**${g.name}:** ` : ""}${g.items.map((x) => (x.id === x.name ? x.id : `${x.name} (\`${x.id}\`)`)).join(", ")}`).join("\n\n");

function partText(page: DocPage, name: string, arg: string): string {
  switch (name) {
    case "doors": case "cards": return "";
    case "call": { const c = callFor(page, ""); return `${c.what}\n\n${fence("text", `${c.method} https://api.joinocelot.com/v1${c.path}`)}\n\nCost: ${c.cost}.`; }
    case "calls": return table(["Call", "What it does", "Cost"], CALLS.map((c) => [`[${c.method} /v1${c.path}](${DOCS}/${c.page}.md)`, c.what, c.cost]));
    case "sample": return sampleFor(page, arg).map((s) => fence(s.lang, s.code)).join("\n\n");
    case "answer": return fence("json", pretty(callFor(page, arg).answer));
    case "filters": return table(["Name", "Type", "Example", "What it does"], filtersFor(page, arg).map((f) => [f.name, kindOf(f), `\`${JSON.stringify(f.example)}\``, f.what + words(f)]));
    case "fields": return table(["Name", "Type", "What it is"], fieldRows(answerFields(callFor(page, ""))));
    case "shape": return table(["Name", "Type", "What it is"], fieldRows(shapeOf(arg)));
    case "example": return fence("json", exampleOf(arg));
    case "problems": return `## Errors\n\n${table(["Code", "Status", "When"], errorsOf(callFor(page, "")).map((e) => [e.code, String(e.status), e.when]))}`;
    case "errors": return table(["Code", "Status", "When", "What to do"], ERRORS.map((e) => [e.code, String(e.status), e.when, e.fix]));
    case "headers": return table(["Header", "What it says"], HEADERS.map(([h, what]) => [h, what]));
    case "packs": return table(["Credits", "Price"], PACKS.map((p) => [p.credits, p.price]));
    case "script": return script(arg).map((s) => fence(s.lang, s.code)).join("\n\n");
    case "signals": return table(["Signal", "Id", "When a company has it"], SIGNALS.map((s) => [s.name, s.id, s.more ?? ""]));
    case "terms": case "list": return listed(LISTS[arg]);
    case "boards": return SYSTEMS.join(", ");
    default: throw new Error(`The docs don't have a part called ${name}`);
  }
}
// Links between the docs' pages lead to the other pages' text, so an assistant can follow them.
const linked = (s: string) => s.replace(/\]\(\/docs\/api(?:\/([a-z-]+))?(#[\w-]+)?\)/g, (_, slug: string | undefined, hash: string | undefined) => `](https://joinocelot.com${slug ? `/docs/api/${slug}.md` : "/docs/api/overview.md"}${hash ?? ""})`).replace(/\]\(\//g, "](https://joinocelot.com/");
export function textOf(page: DocPage): string {
  const body = readPage(page).map((b) => {
    switch (b.kind) {
      case "heading": return `${"#".repeat(b.level)} ${b.text}`;
      case "text": return linked(b.text);
      case "list": return b.items.map((x, i) => `${b.ordered ? `${i + 1}.` : "-"} ${linked(x)}`).join("\n");
      case "table": return linked(table(b.head, b.rows));
      case "code": return fence(b.lang, b.code);
      case "part": return partText(page, b.name, b.arg);
    }
  });
  return `# ${page.title}\n\n${body.filter(Boolean).join("\n\n")}\n`;
}
export const allText = () =>
  `# Ocelot API\n\n> Live jobs from companies' own career pages, and what those jobs say about the companies behind them. This file has every page of the docs at ${DOCS}. An OpenAPI file is at ${DOCS}/openapi.json.\n\nThe address is https://api.joinocelot.com/v1. Send a key in the header "Authorization: Bearer ocelot_live_...". In code, read the key from the environment variable OCELOT_API_KEY and never write it into the code. Filters that aren't in these docs don't exist, and sending one is an error.\n\n${PAGES.map((p) => textOf(p).replace(/^#/gm, (h, at: number) => (at ? h : "#"))).join("\n---\n\n")}`;

// ---------- Search ----------
// t: what to show. p: the page it's on. u: its address. w: other words that find it. Smaller r comes first.
export type Found = { t: string; p: string; u: string; w: string; r: number };
export function searchList(): Found[] {
  const out: Found[] = [];
  for (const g of GROUPS) for (const page of g.pages) {
    const url = pathOf(page.slug), blocks = readPage(page);
    out.push({ t: page.title, p: g.name, u: url, w: `${page.menu} ${page.about}`, r: 0 });
    for (const [i, b] of blocks.entries()) if (b.kind === "heading") {
      const after = blocks[i + 1];
      out.push({ t: plain(b.text), p: page.menu, u: `${url}#${b.id}`, w: after?.kind === "text" ? plain(after.text) : "", r: 2 });
    }
  }
  for (const f of JOB_FILTERS) out.push({ t: f.name, p: "Filter for jobs", u: `/docs/api/search-jobs#${f.name}`, w: f.what, r: 1 });
  for (const f of COMPANY_FILTERS) out.push({ t: f.name, p: "Filter for companies", u: `/docs/api/search-companies#${f.name}`, w: f.what, r: 1 });
  for (const f of JOB_FIELDS) out.push({ t: f.name, p: "Field of a job", u: `/docs/api/job-fields#${f.name}`, w: f.what, r: 1 });
  for (const f of COMPANY_FIELDS) out.push({ t: f.name, p: "Field of a company", u: `/docs/api/company-fields#${f.name}`, w: f.what, r: 1 });
  for (const e of ERRORS) out.push({ t: e.code, p: `Error ${e.status}`, u: `/docs/api/errors#${e.code}`, w: `${e.status} ${e.when}`, r: 1 });
  return out;
}
