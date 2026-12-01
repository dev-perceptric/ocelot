// Job search filters: read from the address (?q=&where=remote&country=VN...), checked against the fixed
// lists, and written back for links. Plain functions, so tests can load them.

import { CITIES, COUNTRIES } from "./places.ts";
import { CATEGORIES, INDUSTRIES, ROLES } from "./taxonomy.ts";
import { isRegion, REGIONS } from "./regions.ts";

export type Filters = {
  q: string;
  where: string[]; // workplaces
  country: string | null;
  city: string | null;
  region: string | null; // a US state or Canadian province, "US-TX"
  category: string | null;
  role: string | null;
  industry: string | null; // the hiring company's industry
  level: string[]; // seniorities
  type: string[]; // employment types
  pay: boolean;
  posted: number | null; // days
  minPay: number | null; // yearly
  sort: "best" | "new";
  noAgency: boolean; // leave out jobs posted by recruiting agencies
  mine: boolean; // "Use my profile": add the signed-in person's job matches (src/lib/matches.ts)
  off: string[]; // parts of the profile they took out: area, where, country, level, pay
  tab: Tab; // signed-in tabs on Find jobs: all, new since the last visit, saved, hidden
};

export const TABS = ["all", "new", "saved", "hidden"] as const;
export type Tab = (typeof TABS)[number];

export const MATCH_PARTS = ["area", "where", "country", "level", "pay"] as const;

export const POSTED = [1, 3, 7, 30];
export const MIN_PAY = [50_000, 75_000, 100_000, 125_000, 150_000, 200_000];
export const POSTED_LABEL: Record<number, string> = { 1: "Past 24 hours", 3: "Past 3 days", 7: "Past week", 30: "Past month" };
export const payLabel = (n: number) => `$${n / 1000}k a year or more`;

const WORKPLACES = ["remote", "hybrid", "on_site"];
const LEVELS = ["intern", "entry", "mid", "senior", "lead", "director", "executive"];
const TYPES = ["full_time", "part_time", "contract", "temporary", "internship"];

type Params = Record<string, string | string[] | undefined>;
const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? v.split(",") : []).map((s) => s.trim()).filter(Boolean);
const one = (v: string | string[] | undefined) => all(v)[0] ?? null;

export function readFilters(p: Params): Filters {
  // Searching for just a state or province ("Texas", "ontario") keeps to it.
  const words = String((Array.isArray(p.q) ? p.q[0] : p.q) ?? "").trim();
  const asRegion = REGIONS.find((r) => r.name.toLowerCase() === words.toLowerCase());
  if (asRegion && !one(p.region)) return readFilters({ ...p, q: undefined, region: asRegion.code });
  const role = one(p.role);
  const roleRow = ROLES.find((r) => r.slug === role) ?? null;
  const category = one(p.category);
  return {
    // Search text keeps its commas; only list filters are comma-separated.
    q: String((Array.isArray(p.q) ? p.q[0] : p.q) ?? "").trim().slice(0, 100),
    where: all(p.where).filter((w) => WORKPLACES.includes(w)),
    country: COUNTRIES.some((c) => c.country_code === one(p.country)) ? one(p.country) : null,
    city: CITIES.some((c) => c.slug === one(p.city)) ? one(p.city) : null,
    region: isRegion(one(p.region)) ? one(p.region) : null,
    // A role implies its category, so the two never disagree.
    category: roleRow?.category ?? (CATEGORIES.some((c) => c.slug === category) ? category : null),
    role: roleRow?.slug ?? null,
    industry: INDUSTRIES.some((i) => i.slug === one(p.industry)) ? one(p.industry) : null,
    level: all(p.level).filter((l) => LEVELS.includes(l)),
    type: all(p.type).filter((t) => TYPES.includes(t)),
    pay: one(p.pay) === "1",
    posted: POSTED.includes(Number(one(p.posted))) ? Number(one(p.posted)) : null,
    minPay: MIN_PAY.includes(Number(one(p.min_pay))) ? Number(one(p.min_pay)) : null,
    sort: one(p.sort) === "new" ? "new" : "best",
    noAgency: one(p.no_agency) === "1",
    mine: one(p.mine) === "1",
    off: one(p.mine) === "1" ? all(p.off).filter((o) => (MATCH_PARTS as readonly string[]).includes(o)) : [],
    tab: (TABS as readonly string[]).includes(one(p.tab) ?? "") ? (one(p.tab) as Tab) : "all",
  };
}

export function filtersQuery(f: Filters, page = 1): string {
  const s = new URLSearchParams();
  if (f.q) s.set("q", f.q);
  if (f.where.length) s.set("where", f.where.join(","));
  if (f.country) s.set("country", f.country);
  if (f.city) s.set("city", f.city);
  if (f.region) s.set("region", f.region);
  if (f.role) s.set("role", f.role);
  else if (f.category) s.set("category", f.category);
  if (f.industry) s.set("industry", f.industry);
  if (f.level.length) s.set("level", f.level.join(","));
  if (f.type.length) s.set("type", f.type.join(","));
  if (f.pay) s.set("pay", "1");
  if (f.posted) s.set("posted", String(f.posted));
  if (f.minPay) s.set("min_pay", String(f.minPay));
  if (f.sort === "new") s.set("sort", "new");
  if (f.noAgency) s.set("no_agency", "1");
  if (f.mine) s.set("mine", "1");
  if (f.mine && f.off.length) s.set("off", f.off.join(","));
  if (f.tab && f.tab !== "all") s.set("tab", f.tab);
  if (page > 1) s.set("page", String(page));
  const out = s.toString();
  return out ? `?${out}` : "";
}

export const activeCount = (f: Filters) =>
  f.where.length + (f.country ? 1 : 0) + (f.city ? 1 : 0) + (f.region ? 1 : 0) + (f.role || f.category ? 1 : 0) + (f.industry ? 1 : 0) + f.level.length + f.type.length + (f.pay ? 1 : 0)
  + (f.posted ? 1 : 0) + (f.minPay ? 1 : 0) + (f.noAgency ? 1 : 0);

// Saved searches keep the filters (without the words) as JSON; the words go in their own column. When a job was
// posted and the order don't apply to alerts, which only send new jobs.
// A search made with "Use my profile" saves mine (and off), so its alerts follow the profile as it changes.
export type SavedFilters = Omit<Filters, "q" | "posted" | "sort" | "minPay" | "noAgency" | "mine" | "off" | "tab"> & { min_pay: number | null; no_agency?: boolean; mine?: boolean; off?: string[] };
export const toSaved = (f: Filters): SavedFilters =>
  ({ where: f.where, country: f.country, city: f.city, region: f.region, category: f.category, role: f.role, industry: f.industry, level: f.level, type: f.type, pay: f.pay, min_pay: f.minPay,
    ...(f.noAgency ? { no_agency: true } : {}), ...(f.mine ? { mine: true, off: f.off } : {}) });

// Reads saved filters back through readFilters, so anything stale or unknown is dropped.
export function fromSaved(query: string, json: unknown): Filters {
  const s = (json && typeof json === "object" ? json : {}) as Record<string, unknown>;
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").join(",") : undefined);
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  return readFilters({
    q: query, where: list(s.where), country: str(s.country), city: str(s.city), region: str(s.region), category: str(s.category), role: str(s.role), industry: str(s.industry),
    level: list(s.level), type: list(s.type), pay: s.pay === true ? "1" : undefined,
    min_pay: typeof s.min_pay === "number" ? String(s.min_pay) : undefined,
    no_agency: s.no_agency === true ? "1" : undefined,
    mine: s.mine === true ? "1" : undefined, off: list(s.off),
  });
}
