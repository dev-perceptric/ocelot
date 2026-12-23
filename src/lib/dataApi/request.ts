// Reads what customers send to the jobs API. Anything unknown or misspelled is an error with a plain explanation: a
// filter that's ignored would send the wrong jobs, and those cost credits. No server imports, so tests can load it.

import { CITIES, COUNTRIES } from "../places.ts";
import { REGIONS } from "../regions.ts";
import { CATEGORIES, INDUSTRIES, ROLES } from "../taxonomy.ts";
import { SIGNAL_TERMS, termId, TOOL_TERMS, TOPIC_TERMS, type Term } from "../terms.ts";

export const WORKPLACE_WORDS = ["on_site", "hybrid", "remote"];
export const LEVEL_WORDS = ["intern", "entry", "mid", "senior", "lead", "director", "executive"];
export const TYPE_WORDS = ["full_time", "part_time", "contract", "temporary", "internship"];
export const MAX_PAGE = 100;
export const MAX_IDS = 1000;
const MAX_TERMS = 50;

// The names are api_search's in supabase/migrations/069_data_api.sql.
export type ApiFilters = {
  p_words?: string; p_company?: string; p_countries?: string[]; p_city?: string; p_region?: string; p_workplaces?: string[];
  p_areas?: string[]; p_role?: string; p_industry?: string; p_levels?: string[]; p_types?: string[]; p_has_pay?: boolean;
  p_min_pay?: number; p_no_agencies?: boolean; p_seen_after?: string; p_seen_before?: string; p_posted_after?: string;
};
// The rest of api_company_search's, in 071_company_data.sql.
export type CompanyFilters = Omit<ApiFilters, "p_company"> & {
  p_tools?: string[]; p_all_tools?: string[]; p_without_tools?: string[]; p_topics?: string[]; p_signals?: string[]; p_named_after?: string;
  p_min_open_jobs?: number; p_max_open_jobs?: number;
};
export type CompanySearch = { filters: CompanyFilters; limit: number; after: Search["after"] };
export type Search = { filters: ApiFilters; limit: number; after: { at: string; id: string } | null };
export type Read<T> = { ok: true; value: T } | { ok: false; message: string };

class Mistake extends Error {}
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

const oneOf = (name: string, v: unknown, known: string[], many: string) => {
  if (typeof v !== "string") throw new Mistake(`${name} has to be text, in quotes.`);
  const found = known.find((k) => k.toLowerCase() === v.trim().toLowerCase());
  if (!found) throw new Mistake(`"${v.slice(0, 60)}" isn't one of the ${many} Ocelot knows. GET /v1/lists shows them all.`);
  return found;
};
const listOf = (name: string, v: unknown, known: string[], many = name) => {
  if (!Array.isArray(v)) throw new Mistake(`${name} has to be a list, like ["${known[0]}"].`);
  if (!v.length) throw new Mistake(`${name} is empty. Leave it out to search all of them.`);
  return [...new Set(v.map((x) => oneOf(`Everything in ${name}`, x, known, many)))];
};
const yesNo = (name: string, v: unknown) => {
  if (typeof v !== "boolean") throw new Mistake(`${name} has to be true or false, without quotes.`);
  return v;
};
const dayOnly = (v: unknown) => {
  if (typeof v !== "string" || !/^2\d{3}-\d{2}-\d{2}$/.test(v)) return null;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) ? v : null;
};
const moment = (name: string, v: unknown) => {
  const m = typeof v === "string" ? /^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.exec(v) : null;
  const at = m && dayOnly(m[1]) ? new Date(v as string) : null;
  if (!at || Number.isNaN(at.getTime())) throw new Mistake(`${name} has to be a date like 2026-12-15, or a time with its zone like 2026-12-15T09:00:00Z.`);
  return at.toISOString();
};

const slugs = (list: readonly { slug: string }[]) => list.map((x) => x.slug);
const COUNTRY_CODES = COUNTRIES.map((c) => c.country_code);
const FILTERS: Record<string, (v: unknown) => ApiFilters> = {
  words: (v) => {
    if (typeof v !== "string") throw new Mistake("words has to be text, in quotes.");
    if (/\u0000/.test(v)) throw new Mistake("words has a character that can't be searched for.");
    if (v.trim().length > 100) throw new Mistake("words can be up to 100 characters.");
    if (!v.trim()) throw new Mistake("words is empty. Leave it out to search every job.");
    return { p_words: v.trim() };
  },
  company: (v) => {
    if (!isId(v)) throw new Mistake("company has to be a company's id. GET /v1/companies?q=name finds it.");
    return { p_company: v.toLowerCase() };
  },
  countries: (v) => ({ p_countries: listOf("countries", v, COUNTRY_CODES) }),
  city: (v) => ({ p_city: oneOf("city", v, slugs(CITIES), "cities") }),
  region: (v) => ({ p_region: oneOf("region", v, REGIONS.map((r) => r.code), "regions") }),
  workplaces: (v) => ({ p_workplaces: listOf("workplaces", v, WORKPLACE_WORDS) }),
  areas: (v) => ({ p_areas: listOf("areas", v, slugs(CATEGORIES)) }),
  role: (v) => ({ p_role: oneOf("role", v, slugs(ROLES), "roles") }),
  industry: (v) => ({ p_industry: oneOf("industry", v, slugs(INDUSTRIES), "industries") }),
  levels: (v) => ({ p_levels: listOf("levels", v, LEVEL_WORDS) }),
  types: (v) => ({ p_types: listOf("types", v, TYPE_WORDS) }),
  has_pay: (v) => ({ p_has_pay: yesNo("has_pay", v) }),
  min_pay: (v) => {
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 100_000_000) throw new Mistake("min_pay has to be a whole number, the pay for a year.");
    return { p_min_pay: v };
  },
  no_agencies: (v) => ({ p_no_agencies: yesNo("no_agencies", v) }),
  first_seen_after: (v) => ({ p_seen_after: moment("first_seen_after", v) }),
  first_seen_before: (v) => ({ p_seen_before: moment("first_seen_before", v) }),
  posted_after: (v) => {
    if (!dayOnly(v)) throw new Mistake("posted_after has to be a date like 2026-12-15.");
    return { p_posted_after: v as string };
  },
};
export const FILTER_NAMES = Object.keys(FILTERS);

// Tools, topics and signals, by id or by name: "Power BI" is the same as "power_bi".
const termsOf = (name: string, v: unknown, known: Term[], many: string) => {
  const ids = known.map((t) => t.id);
  const list = listOf(name, Array.isArray(v) ? v.map((x) => (typeof x === "string" && known.some((t) => t.id === termId(x)) ? termId(x) : x)) : v, ids, many);
  if (list.length > MAX_TERMS) throw new Mistake(`${name} can have up to ${MAX_TERMS}.`);
  return list;
};
const jobCount = (name: string, v: unknown) => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 1_000_000) throw new Mistake(`${name} has to be a whole number, 1 or more.`);
  return v;
};
const COMPANY_FILTERS: Record<string, (v: unknown) => CompanyFilters> = {
  tools: (v) => ({ p_tools: termsOf("tools", v, TOOL_TERMS, "tools") }),
  all_tools: (v) => ({ p_all_tools: termsOf("all_tools", v, TOOL_TERMS, "tools") }),
  without_tools: (v) => ({ p_without_tools: termsOf("without_tools", v, TOOL_TERMS, "tools") }),
  topics: (v) => ({ p_topics: termsOf("topics", v, TOPIC_TERMS, "topics") }),
  signals: (v) => ({ p_signals: termsOf("signals", v, SIGNAL_TERMS, "signals") }),
  new_since: (v) => ({ p_named_after: moment("new_since", v) }),
  min_open_jobs: (v) => ({ p_min_open_jobs: jobCount("min_open_jobs", v) }),
  max_open_jobs: (v) => ({ p_max_open_jobs: jobCount("max_open_jobs", v) }),
  ...Object.fromEntries(Object.entries(FILTERS).filter(([name]) => name !== "company")),
};
export const COMPANY_FILTER_NAMES = Object.keys(COMPANY_FILTERS);

const object = (body: unknown): Record<string, unknown> => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Mistake("Send a JSON object, like {\"words\": \"salesforce\"}.");
  return body as Record<string, unknown>;
};
const read = <T>(work: () => T): Read<T> => {
  try { return { ok: true, value: work() }; } catch (e) {
    if (e instanceof Mistake) return { ok: false, message: e.message };
    throw e;
  }
};

// Where a page ended: the last job's time, exactly as the database wrote it, and its id.
export const writeNext = (at: string, id: string) => Buffer.from(JSON.stringify([at, id])).toString("base64url");
function readNext(v: unknown): { at: string; id: string } {
  try {
    const [at, id] = JSON.parse(Buffer.from(String(v), "base64url").toString()) as unknown[];
    if (typeof at === "string" && /^2\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?\+00:00$/.test(at) && !Number.isNaN(Date.parse(at)) && isId(id)) return { at, id };
  } catch {}
  throw new Mistake("next has to be the exact text from the last page. Leave it out to start from the newest.");
}

function readPage<F extends object>(body: unknown, known: Record<string, (v: unknown) => F>) {
  const { limit, next, ...rest } = object(body);
  const filters = {} as F;
  const names = Object.keys(known);
  for (const [name, v] of Object.entries(rest)) {
    if (!Object.hasOwn(known, name)) {
      const near = names.find((f) => f.startsWith(name.slice(0, 5).replace(/y$/, "")) && name.length > 2);
      throw new Mistake(`"${name.slice(0, 60)}" isn't a filter. ${near ? `Did you mean ${near}? ` : ""}The filters are ${names.join(", ")}.`);
    }
    // null is the same as leaving it out.
    if (v !== null) Object.assign(filters, known[name](v));
  }
  if (limit != null && (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE)) throw new Mistake(`limit has to be a whole number from 1 to ${MAX_PAGE}.`);
  return { filters, limit: (limit as number | null | undefined) ?? 25, after: next == null ? null : readNext(next) };
}
export const readSearch = (body: unknown): Read<Search> => read(() => readPage(body, FILTERS));
export const readCompanySearch = (body: unknown): Read<CompanySearch> => read(() => {
  const search = readPage(body, COMPANY_FILTERS), f = search.filters;
  if (f.p_named_after && !f.p_tools && !f.p_all_tools && !f.p_topics && !f.p_signals) {
    throw new Mistake("new_since goes with tools, all_tools, topics or signals, and finds companies where one of them is new. For companies with a new job, use first_seen_after.");
  }
  if (f.p_min_open_jobs && f.p_max_open_jobs && f.p_min_open_jobs > f.p_max_open_jobs) throw new Mistake("min_open_jobs is higher than max_open_jobs, so no company can fit.");
  return search;
});

// Websites come as people write them ("https://www.Acme.com/jobs"), and are compared as website_domain does in the
// database: "acme.com". A company is only found by its own address, so parts in front such as "careers." count.
export const readSites = (body: unknown): Read<string[]> => read(() => {
  const { websites, ...rest } = object(body);
  if (Object.keys(rest).length || !Array.isArray(websites) || !websites.length) throw new Mistake('Send the websites as {"websites": ["acme.com"]}.');
  if (websites.length > MAX_PAGE) throw new Mistake(`Send up to ${MAX_PAGE} websites at a time.`);
  return [...new Set(websites.map((w) => {
    const site = typeof w === "string" ? w.trim().toLowerCase().replace(/^(https?:\/\/)?(www\.)?/, "").replace(/[/:?#].*$/, "") : "";
    if (site.length > 253 || !/^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+$/u.test(site)) throw new Mistake(`"${String(w).slice(0, 60)}" isn't a website. Send addresses like acme.com.`);
    return site;
  }))];
});

export const readIds = (body: unknown): Read<string[]> => read(() => {
  const { ids, ...rest } = object(body);
  if (Object.keys(rest).length || !Array.isArray(ids) || !ids.length) throw new Mistake('Send the job ids as {"ids": ["..."]}.');
  if (ids.length > MAX_IDS) throw new Mistake("Send up to 1,000 ids at a time.");
  const wrong = ids.find((x) => !isId(x));
  if (wrong !== undefined) throw new Mistake(`"${String(wrong).slice(0, 60)}" isn't a job id.`);
  return [...new Set(ids.map((x) => (x as string).toLowerCase()))];
});
