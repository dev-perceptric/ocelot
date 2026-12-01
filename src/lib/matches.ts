// Job matches (docs/m9-job-search.md, part 1): what a person wants, from their profile, turned into a search and into
// short notes on each job ("Pay meets your $110k", "Remote OK in Canada"). Plain functions, so tests and the browser
// can load them.

import { SENIORITY, type Job } from "./jobs.ts";
import { countryName } from "./places.ts";
import { MIN_PAY, type Filters } from "./search.ts";
import { CATEGORIES } from "./taxonomy.ts";

export type MatchPrefs = { areas: string[]; where: string[]; countries: string[]; levels: string[]; minPay: number | null };
export const NO_PREFS: MatchPrefs = { areas: [], where: [], countries: [], levels: [], minPay: null };

export const MATCH_LEVELS = ["intern", "entry", "mid", "senior", "lead", "director", "executive"] as const;
export const MATCH_WHERE = [{ value: "remote", label: "Remote" }, { value: "hybrid", label: "Hybrid" }, { value: "on_site", label: "On-site" }] as const;
export const MATCH_PAY = MIN_PAY;

const AREA = new Map<string, string>(CATEGORIES.map((c) => [c.slug, c.name]));
const WHERE = new Map<string, string>(MATCH_WHERE.map((w) => [w.value, w.label]));

type ProfileRow = { match_areas?: string[] | null; open_to?: string[] | null; work_countries?: string[] | null; match_levels?: string[] | null; match_min_pay?: number | null };

export function prefsFromProfile(p: ProfileRow | null | undefined): MatchPrefs {
  return {
    areas: (p?.match_areas ?? []).filter((a) => AREA.has(a)),
    where: (p?.open_to ?? []).filter((w) => WHERE.has(w)),
    countries: p?.work_countries ?? [],
    levels: (p?.match_levels ?? []).filter((l) => (MATCH_LEVELS as readonly string[]).includes(l)),
    minPay: p?.match_min_pay ?? null,
  };
}

export const hasPrefs = (p: MatchPrefs) => Boolean(p.areas.length || p.where.length || p.countries.length || p.levels.length || p.minPay);

// Checks prefs sent from the browser against the fixed lists. Countries are checked by the database.
export function cleanPrefs(raw: unknown): MatchPrefs | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const list = (v: unknown, ok: (x: string) => boolean, max: number) =>
    Array.isArray(v) && v.length <= max && v.every((x) => typeof x === "string" && ok(x)) ? [...new Set(v as string[])] : null;
  const areas = list(r.areas, (a) => AREA.has(a), 14);
  const where = list(r.where, (w) => WHERE.has(w), 3);
  const countries = list(r.countries, (c) => /^[A-Z]{2}$/.test(c), 64);
  const levels = list(r.levels, (l) => (MATCH_LEVELS as readonly string[]).includes(l), 7);
  const minPay = r.minPay === null || r.minPay === undefined ? null : MATCH_PAY.includes(Number(r.minPay)) ? Number(r.minPay) : undefined;
  if (!areas || !where || !countries || !levels || minPay === undefined) return null;
  return { areas, where, countries, levels, minPay };
}

// What "Use my profile" adds to a search. A filter the person set themselves wins over the profile, and parts they
// took out (off) are left out.
export type MatchSearch = { where?: string[]; level?: string[]; minPay?: number | null; countries?: string[]; categories?: string[] };
export function matchSearch(f: Pick<Filters, "where" | "level" | "minPay" | "country" | "city" | "region" | "category" | "role" | "off">, p: MatchPrefs): MatchSearch {
  const out: MatchSearch = {};
  const on = (part: string) => !f.off.includes(part);
  if (!f.where.length && p.where.length && on("where")) out.where = p.where;
  if (!f.level.length && p.levels.length && on("level")) out.level = p.levels;
  if (!f.minPay && p.minPay && on("pay")) out.minPay = p.minPay;
  if (!f.country && !f.city && !f.region && p.countries.length && on("country")) out.countries = p.countries;
  if (!f.category && !f.role && p.areas.length && on("area")) out.categories = p.areas;
  return out;
}

const or = (names: string[], many: string) => (names.length <= 2 ? names.join(" or ") : `${names.length} ${many}`);

// The profile's parts as removable chips on Find jobs: "Marketing or Product", "Remote or Hybrid", "Canada or US".
export function matchChips(p: MatchPrefs): { part: string; label: string }[] {
  const out: { part: string; label: string }[] = [];
  if (p.areas.length) out.push({ part: "area", label: or(p.areas.map((a) => AREA.get(a) ?? a), "job areas") });
  if (p.where.length) out.push({ part: "where", label: or(p.where.map((w) => WHERE.get(w) ?? w), "workplaces") });
  if (p.countries.length) out.push({ part: "country", label: or(p.countries.map(countryName), "countries") });
  if (p.levels.length) out.push({ part: "level", label: or(p.levels.map((l) => SENIORITY[l] ?? l), "levels") });
  if (p.minPay) out.push({ part: "pay", label: `$${p.minPay / 1000}k+ a year` });
  return out;
}

export type Note = { ok: boolean; text: string };

// How a job fits the person, in a few words each. Only what the job and the profile both say.
export function matchNotes(job: Pick<Job, "salary_min" | "salary_max" | "salary_period" | "eligible_countries" | "workplace" | "seniority">, p: MatchPrefs): Note[] {
  const out: Note[] = [];
  const top = job.salary_max ?? job.salary_min;
  if (p.minPay && top !== null && top !== undefined && job.salary_period === "year") {
    out.push(top >= p.minPay ? { ok: true, text: `Pay meets your $${p.minPay / 1000}k` } : { ok: false, text: "Pay below your lowest" });
  }
  if (p.countries.length && job.eligible_countries?.length) {
    const c = p.countries.find((x) => job.eligible_countries.includes(x));
    out.push(c ? { ok: true, text: `${job.workplace === "remote" ? "Remote OK" : "Open"} in ${countryName(c)}` } : { ok: false, text: "Not open in your countries" });
  }
  if (p.levels.length && job.seniority) {
    out.push(p.levels.includes(job.seniority) ? { ok: true, text: `${SENIORITY[job.seniority]} fits your level` } : { ok: false, text: SENIORITY[job.seniority] ?? job.seniority });
  }
  if (p.where.length && job.workplace && !p.where.includes(job.workplace)) out.push({ ok: false, text: WHERE.get(job.workplace) ?? job.workplace });
  return out;
}

// A starting guess at levels from years of experience, for "Fill in from my résumé".
export function levelsFromYears(years: number | null | undefined): string[] {
  if (years === null || years === undefined) return [];
  if (years < 2) return ["entry"];
  if (years < 5) return ["mid"];
  if (years < 9) return ["senior"];
  return ["senior", "lead"];
}
