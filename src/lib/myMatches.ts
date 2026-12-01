import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { matchSearch, NO_PREFS, prefsFromProfile, type MatchPrefs } from "@/lib/matches";
import type { Filters } from "@/lib/search";
import type { SearchInput } from "@/lib/queries";

type Client = Awaited<ReturnType<typeof createClient>>;

// The signed-in person's job matches from their profile (docs/m9-job-search.md, part 1).
export async function myMatchPrefs(supabase: Client, userId: string | null | undefined): Promise<MatchPrefs> {
  if (!userId) return NO_PREFS;
  const { data } = await supabase.from("profiles").select("match_areas, open_to, work_countries, match_levels, match_min_pay").eq("id", userId).maybeSingle();
  return prefsFromProfile(data);
}

// A Find jobs search with "Use my profile" filled in from the profile.
export function withMatches(f: Filters, prefs: MatchPrefs): SearchInput {
  if (!f.mine) return f;
  const m = matchSearch(f, prefs);
  return { ...f, where: m.where ?? f.where, level: m.level ?? f.level, minPay: m.minPay ?? f.minPay, countries: m.countries, categories: m.categories };
}
