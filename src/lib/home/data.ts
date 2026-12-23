import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { supabaseReady } from "@/lib/env";
import { countJobs, hiringCompanies, searchJobs, type SearchInput } from "@/lib/queries";
import { createVisitor } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/taxonomy";
import { SIGNAL_PAGES } from "@/lib/signalPages";
import { asQuery, countLine, isOwnFirst, isSystem, pickByKey, pickSearch, quoteFor, stackOf, toolIn, toolLogo, toolsIn, TOOLS, TOPICS, type Pick, type Quote, type Stack } from "./signals";

// The live numbers and examples on the home page. Counts change slowly, so they're kept for a day and shared by every
// visitor; the companies and jobs under them are at most 5 minutes old (searchJobs keeps those).

async function counted(searches: [string, SearchInput][]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  const todo = [...searches];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let next = todo.shift(); next; next = todo.shift()) out[next[0]] = await countJobs(next[1]);
  }));
  // countJobs answers 0 when the database is busy. Never keep a day of empty numbers.
  if (Object.values(out).filter(Boolean).length < searches.length * 0.8) throw new Error("home counts: too many empty");
  return out;
}

// Tools and topics are counted apart, so one slow half never empties the other.
const cachedTools = unstable_cache(async () => counted(TOOLS.map((t) => [t.name, { q: asQuery(t.name) }])), ["home-tools-v1"], { revalidate: 86_400 });
const cachedTopics = unstable_cache(async () => counted(TOPICS.map((t) => [t, { q: asQuery(t) }])), ["home-topics-v1"], { revalidate: 86_400 });

// How many live job posts mention each tool and topic. Empty when the database can't answer; the page then hides them.
export async function mentions(): Promise<Record<string, number>> {
  if (!supabaseReady) return {};
  const none = (e: unknown): Record<string, number> => { console.error(e); return {}; };
  const [tools, topics] = await Promise.all([cachedTools().catch(none), cachedTopics().catch(none)]);
  return { ...tools, ...topics };
}

const cachedAreas = unstable_cache(async () => counted(CATEGORIES.map((c) => [c.slug, { category: c.slug }])), ["home-areas-v1"], { revalidate: 86_400 });
export async function jobsByArea(): Promise<{ slug: string; name: string; jobs: number }[]> {
  if (!supabaseReady) return [];
  try {
    const n = await cachedAreas();
    return CATEGORIES.filter((c) => c.slug !== "other" && n[c.slug]).map((c) => ({ ...c, jobs: n[c.slug] })).sort((a, b) => b.jobs - a.jobs);
  } catch (e) { console.error(e); return []; }
}

export type SignalRow = {
  company: string; slug: string; logo: string | null; open: number;
  job: { title: string; slug: string }; quote: Quote | null; tools: string[];
};
export type Signals = { total: number; rows: SignalRow[] };

// Companies whose live job posts match a pick, one job each, with the sentence the words were found in.
const cachedSignals = unstable_cache(async (key: string): Promise<Signals> => {
  const pick = JSON.parse(key) as Pick;
  const [{ jobs, total }, companies] = await Promise.all([searchJobs(pickSearch(pick), 1, 24), hiringCompanies()]);
  if (!jobs.length) throw new Error(`home signals: nothing for ${pick.label}`);
  const { data, error } = await createVisitor().from("jobs").select("id, description").in("id", jobs.map((j) => j.id));
  if (error) throw new Error(`home signals: ${error.message}`);
  const text = new Map((data ?? []).map((d) => [d.id, d.description ?? ""]));
  const open = new Map(companies.map((c) => [c.slug, c.jobs]));
  const seen = new Set<string>();
  const rows = jobs.flatMap((j): SignalRow[] => {
    const body = text.get(j.id) ?? "";
    // The company itself doesn't count: Shopify's own jobs all say Shopify.
    if (!j.org || isSystem(j.org.name) || seen.has(j.org.slug) || (pick.q && j.org.name.toLowerCase().includes(pick.q.toLowerCase()))) return [];
    const quote = pick.q ? quoteFor(body, pick.q) : null;
    if (pick.q && !quote) return [];
    seen.add(j.org.slug);
    return [{
      company: j.org.name, slug: j.org.slug, logo: j.org.logo_url, open: open.get(j.org.slug) ?? 1,
      job: { title: j.title, slug: j.slug }, quote, tools: toolsIn(body).filter((t) => t !== pick.q).slice(0, 4),
    }];
  });
  // Companies with a logo first, so the examples are easy to recognise.
  // For a first hire, the companies that say it about themselves come before that.
  const own = (r: SignalRow) => Number(pick.key.startsWith("first-") && isOwnFirst(r.quote));
  return { total, rows: rows.sort((a, b) => own(b) - own(a) || Number(Boolean(b.logo)) - Number(Boolean(a.logo))).slice(0, 6) };
}, ["home-signals-v5"], { tags: ["posts"], revalidate: 3600 });

export async function signalsFor(pick: Pick): Promise<Signals> {
  if (!supabaseReady) return { total: 0, rows: [] };
  try { return await cachedSignals(JSON.stringify(pick)); } catch (e) { console.error(e); return { total: 0, rows: [] }; }
}

// Companies that fit what someone typed, for the tool lookup. Names only, from the list of companies hiring.
export async function companiesLike(typed: string, max = 7): Promise<{ name: string; slug: string; logo: string | null }[]> {
  const q = typed.trim().toLowerCase();
  if (q.length < 2) return [];
  const all = (await hiringCompanies()).filter((c) => !isSystem(c.name));
  const starts = all.filter((c) => c.name.toLowerCase().startsWith(q)), holds = all.filter((c) => !starts.includes(c) && c.name.toLowerCase().includes(q));
  return [...starts, ...holds].slice(0, max).map((c) => ({ name: c.name, slug: c.slug, logo: c.logo_url }));
}

// The tools one company names, read from its newest live job posts (up to 100). Kept for a day.
const READ = 100;
const cachedStack = unstable_cache(async (slug: string): Promise<Stack | null> => {
  const c = (await hiringCompanies()).find((x) => x.slug === slug);
  if (!c || isSystem(c.name)) return null;
  const db = createVisitor();
  const { data: org, error: noOrg } = await db.from("orgs").select("id").eq("slug", slug).maybeSingle();
  if (noOrg) throw new Error(`company stack: ${noOrg.message}`);
  if (!org) return null;
  const { data, error } = await db.from("jobs").select("title, slug, description").eq("org_id", org.id).eq("status", "published")
    .order("published_at", { ascending: false }).limit(READ);
  if (error) throw new Error(`company stack: ${error.message}`);
  const posts = data ?? [];
  return { company: c.name, slug, logo: c.logo_url, open: c.jobs, read: posts.length, tools: stackOf(c.name, posts) };
}, ["company-stack-v2"], { tags: ["posts"], revalidate: 86_400 });

// Null: no such company on the list. Undefined: the database didn't answer.
export async function companyStack(slug: string): Promise<Stack | null | undefined> {
  if (!supabaseReady) return null;
  // Only companies on the list are read and kept, so made-up addresses never fill the cache.
  if (!(await hiringCompanies()).some((c) => c.slug === slug)) return null;
  try { return await cachedStack(slug); } catch (e) { console.error(e); return undefined; }
}

// One real example for each signals page, for the hub and the cards that link to it. No company is used twice.
export type Example = { slug: string; company: string; logo: string | null; job: { title: string; slug: string } | null; quote: Quote | null; note: string; at: string; open: number; tool: string | null; count: string | null };
const cachedExamples = unstable_cache(async (): Promise<Example[]> => {
  const found: { slug: string; pick: Pick; got: Signals }[] = [];
  const todo = SIGNAL_PAGES.filter((s) => !s.panel);
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let s = todo.shift(); s; s = todo.shift()) { const p = pickByKey(s.clues[0])!; found.push({ slug: s.slug, pick: p, got: await signalsFor(p) }); }
  }));
  const used = new Set<string>();
  const out = SIGNAL_PAGES.flatMap((s): Example[] => {
    const f = found.find((x) => x.slug === s.slug);
    const free = f?.got.rows.filter((x) => !used.has(x.slug)) ?? [];
    // A growing team is about how many jobs are open, so that one shows the company with the most.
    const many = s.slug === "growing-team";
    const r = many ? [...free].sort((a, b) => b.open - a.open)[0] : free[0];
    if (!f || !r || (many && r.open < 10)) return [];
    used.add(r.slug);
    const label = f.pick.q ?? "";
    const base = { slug: s.slug, company: r.company, logo: r.logo, at: r.slug, open: r.open, tool: toolIn(label), count: countLine(f.pick, f.got.total) };
    if (many) return [{ ...base, job: null, quote: null, note: `has ${r.open} open jobs` }];
    return [{ ...base, job: r.job, quote: r.quote, note: label ? `mentions ${toolLogo(label) ? label : `“${label}”`}` : "is hiring" }];
  });
  const wide = SIGNAL_PAGES.find((s) => s.panel === "stack");
  for (const slug of ["gitlab", "databricks", "stripe"]) {
    const t = wide && !used.has(slug) ? await companyStack(slug) : null;
    if (!wide || !t?.tools.length) continue;
    out.push({ slug: wide.slug, company: t.company, logo: t.logo, at: t.slug, open: t.open, tool: t.tools[0].name, count: null, job: null, quote: null, note: `names ${t.tools[0].name} in ${t.tools[0].posts} of its newest ${t.read} posts` });
    break;
  }
  if (out.length < SIGNAL_PAGES.length * 0.7) throw new Error("signal examples: too many empty");
  return out;
}, ["signal-examples-v5"], { tags: ["posts"], revalidate: 21_600 });
// Several parts of a page ask for these at once, so one request looks them up only once.
export const signalExamples = cache(async (): Promise<Example[]> => {
  if (!supabaseReady) return [];
  try { return await cachedExamples(); } catch (e) { console.error(e); return []; }
});
