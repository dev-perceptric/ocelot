import "server-only";
import { unstable_cache } from "next/cache";
import { supabaseReady } from "@/lib/env";
import { countJobs, hiringCompanies, searchJobs, type SearchInput } from "@/lib/queries";
import { createVisitor } from "@/lib/supabase/server";
import { CATEGORIES } from "@/lib/taxonomy";
import { asQuery, quoteFor, toolsIn, TOOLS, TOPICS, type Pick, type Quote, isSystem } from "./signals";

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

const cachedCounts = unstable_cache(async () => counted([
  ...TOOLS.map((t): [string, SearchInput] => [t.name, { q: asQuery(t.name) }]),
  ...TOPICS.map((t): [string, SearchInput] => [t, { q: asQuery(t) }]),
]), ["home-counts-v1"], { revalidate: 86_400 });

// How many live job posts mention each tool and topic. Empty when the database can't answer; the page then hides them.
export async function mentions(): Promise<Record<string, number>> {
  if (!supabaseReady) return {};
  try { return await cachedCounts(); } catch (e) { console.error(e); return {}; }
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
  const [{ jobs, total }, companies] = await Promise.all([searchJobs(pick.q ? { q: asQuery(pick.q) } : { category: pick.category }, 1, 24), hiringCompanies()]);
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
  return { total, rows: rows.sort((a, b) => Number(Boolean(b.logo)) - Number(Boolean(a.logo))).slice(0, 6) };
}, ["home-signals-v2"], { revalidate: 3600 });

export async function signalsFor(pick: Pick): Promise<Signals> {
  if (!supabaseReady) return { total: 0, rows: [] };
  try { return await cachedSignals(JSON.stringify(pick)); } catch (e) { console.error(e); return { total: 0, rows: [] }; }
}
