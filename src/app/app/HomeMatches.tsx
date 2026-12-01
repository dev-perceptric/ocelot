import Link from "next/link";
import { JobCard } from "@/components/JobCard";
import { hasPrefs, matchNotes, prefsFromProfile } from "@/lib/matches";
import { withMatches } from "@/lib/myMatches";
import { cardStates, searchJobs } from "@/lib/queries";
import { hiddenSets } from "@/lib/myJobs";
import { readFilters } from "@/lib/search";
import type { SearchStatus } from "@/lib/searchStatus";
import type { createClient } from "@/lib/supabase/server";
import { MatchSetup } from "./matches/MatchSetup";

// Home's job matches (docs/m9-job-search.md, part 1). With none set: the setup card, until the person saves or skips
// it. With matches: "New jobs for you", the best matches posted this week. Open to offers shows only the top three;
// a paused or finished search shows none (the status note says why).
export async function HomeMatches({ supabase, userId, status }: { supabase: Awaited<ReturnType<typeof createClient>>; userId: string; status: SearchStatus }) {
  if (status === "paused" || status === "hired") return null;
  const [{ data: me }, { count: resumes }] = await Promise.all([
    supabase.from("profiles").select("match_areas, open_to, work_countries, match_levels, match_min_pay, preferences").eq("id", userId).maybeSingle(),
    supabase.from("documents").select("id", { count: "exact", head: true }).eq("user_id", userId).is("deleted_at", null),
  ]);
  const prefs = prefsFromProfile(me);
  if (!hasPrefs(prefs)) {
    const skipped = Boolean((me?.preferences as Record<string, unknown> | null)?.matches_skipped);
    if (skipped) return null;
    return (
      <section className="mt-8 border border-border bg-surface p-5 rounded-[var(--radius-card)] md:p-6">
        <p className="text-body text-muted">Tell Ocelot what you want. Matching jobs show here every time you sign in. Only you can see this.</p>
        <div className="mt-4"><MatchSetup initial={prefs} first hasResume={Boolean(resumes)} /></div>
      </section>
    );
  }
  const size = status === "open" ? 3 : 6;
  const all = readFilters({ mine: "1" });
  const [{ jobs: found, total }, { total: week }, hidden] = await Promise.all([
    searchJobs({ ...withMatches(all, prefs), posted: 7 }, 1, size + 6),
    searchJobs(withMatches(all, prefs), 1, 1),
    hiddenSets(supabase),
  ]);
  // Jobs and companies the person hid stay hidden here too.
  const jobs = found.filter((j) => !hidden.jobs.has(j.id) && !hidden.orgs.has(j.org_id)).slice(0, size);
  const states = await cardStates(jobs.map((j) => j.id));
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-card font-bold">{status === "open" ? "Your best matches" : "New jobs for you"}</h2>
          <p className="mt-1 text-meta text-muted">
            {total ? `${total.toLocaleString("en-US")} posted this week` : "None posted this week yet"}{status === "open" ? ". Open to offers: only your top matches." : "."}{" "}
            <Link href="/app/profile#matches" className="underline">Edit matches</Link>
          </p>
        </div>
        <Link href="/app/jobs?mine=1" className="font-bold underline">See all {week.toLocaleString("en-US")}</Link>
      </div>
      {jobs.length ? (
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {jobs.map((j) => (
            <JobCard key={j.id} job={j} company={j.org?.name ?? ""} agency={j.org?.agency?.name} logo={j.org?.logo_url} state={states[j.id] ?? null} signedIn notes={matchNotes(j, prefs)} />
          ))}
        </div>
      ) : (
        <p className="mt-3 border border-border bg-surface p-5 text-body text-muted rounded-[var(--radius-card)]">No new matches this week. New jobs come in every hour, or <Link href="/app/profile#matches" className="underline">widen your matches</Link>.</p>
      )}
    </section>
  );
}
