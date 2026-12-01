"use server";

import { revalidatePath } from "next/cache";
import { cleanPrefs, hasPrefs, levelsFromYears, type MatchPrefs } from "@/lib/matches";
import { countJobs } from "@/lib/queries";
import { currentUser } from "@/lib/supabase/server";

type Result = { ok: boolean; message?: string };

// Job matches (docs/m9-job-search.md, part 1). Workplaces and countries are the same fields as on the profile form;
// withPlaces={false} (the profile page, where the form above has them) leaves those two alone.
export async function saveMatches(raw: unknown, withPlaces = true): Promise<Result> {
  const prefs = cleanPrefs(raw);
  if (!prefs) return { ok: false, message: "Choose from the lists." };
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false, message: "Your session ended. Log in again." };
  const { error } = await supabase.from("profiles").update({
    match_areas: prefs.areas, match_levels: prefs.levels, match_min_pay: prefs.minPay,
    ...(withPlaces ? { open_to: prefs.where, work_countries: prefs.countries } : {}),
  }).eq("id", user.id);
  revalidatePath("/app", "layout");
  return { ok: !error, message: "That didn't save. Try again." };
}

// How many live jobs fit, while the person picks.
export async function countMatches(raw: unknown): Promise<number | null> {
  const p = cleanPrefs(raw);
  if (!p) return null;
  return countJobs({ where: p.where, level: p.levels, minPay: p.minPay, countries: p.countries, categories: p.areas });
}

// "Skip for now": Home stops asking until the person sets matches from their profile.
export async function skipMatches(): Promise<Result> {
  const { supabase, user } = await currentUser();
  if (!user) return { ok: false };
  const { data } = await supabase.from("profiles").select("preferences").eq("id", user.id).maybeSingle();
  const prefs = (data?.preferences && typeof data.preferences === "object" && !Array.isArray(data.preferences) ? data.preferences : {}) as Record<string, unknown>;
  const { error } = await supabase.from("profiles").update({ preferences: { ...prefs, matches_skipped: true } }).eq("id", user.id);
  revalidatePath("/app");
  return { ok: !error };
}

// "Fill in from my résumé": job areas from the résumés' tags (the default résumé's first), levels from years of
// experience, workplaces and countries from the profile. Each part says where it came from.
export async function matchesFromResumes(): Promise<{ prefs: Partial<MatchPrefs>; from: string[] } | null> {
  const { supabase, user } = await currentUser();
  if (!user) return null;
  const [{ data: docs }, { data: profile }] = await Promise.all([
    supabase.from("documents").select("id, name, created_at, prefs:resume_prefs(areas, is_default)").eq("user_id", user.id).is("deleted_at", null).order("created_at", { ascending: false }),
    supabase.from("profiles").select("years_experience, open_to, work_countries, country_code").eq("id", user.id).maybeSingle(),
  ]);
  const rows = (docs ?? []).map((d) => ({ name: d.name, ...((Array.isArray(d.prefs) ? d.prefs[0] : d.prefs) as { areas: string[]; is_default: boolean } | null ?? { areas: [], is_default: false }) }));
  rows.sort((a, b) => Number(b.is_default) - Number(a.is_default));
  const areas = [...new Set(rows.flatMap((r) => r.areas))].slice(0, 4);
  const prefs: Partial<MatchPrefs> = {};
  const from: string[] = [];
  if (areas.length) { prefs.areas = areas; from.push(`job areas from ${rows.filter((r) => r.areas.length).map((r) => r.name).slice(0, 2).join(" and ")}`); }
  const levels = levelsFromYears(profile?.years_experience);
  if (levels.length) { prefs.levels = levels; from.push(`level from your ${profile?.years_experience} years of experience`); }
  if (profile?.open_to?.length) { prefs.where = profile.open_to; from.push("workplaces from your profile"); }
  const countries = profile?.work_countries?.length ? profile.work_countries : profile?.country_code ? [profile.country_code] : [];
  if (countries.length) { prefs.countries = countries; from.push("countries from your profile"); }
  return hasPrefs({ areas: [], where: [], countries: [], levels: [], minPay: null, ...prefs }) ? { prefs, from } : { prefs: {}, from: [] };
}
